// One simulated ESP32 board.
//
// A real ESP32 runs loop() in one FreeRTOS task, ESP-NOW callbacks in the Wi-Fi
// task and esp_timer callbacks in a third. Each task here is an Emscripten
// fiber with its own stack, so delay() inside a receive callback suspends that
// callback while loop() keeps running, as on the hardware.
//
// Time is virtual. The host calls board_run(now); every task that is due runs
// until it waits again, and board_next_wake() says when to call back. Tasks only
// switch at waits (delay, I2C transfers, radio sends, the end of loop()).
#include "board.h"

#include <emscripten.h>
#include <emscripten/fiber.h>

#include <deque>
#include <vector>

#include "Arduino.h"
#include "ESP32Servo.h"
#include "SPI.h"
#include "WiFi.h"
#include "Wire.h"
#include "esp_now.h"

// ---------------------------------------------------------------- host hooks
EM_JS(void, host_radio_send, (const uint8_t *mac, const uint8_t *data, int len), {
  Module.host.radioSend(HEAPU8.slice(mac, mac + 6), HEAPU8.slice(data, data + len));
});
EM_JS(uint32_t, host_random, (), { return Module.host.random(); });
EM_JS(void, host_serial, (const uint8_t *data, int len), {
  Module.host.serial(HEAPU8.slice(data, data + len));
});
EM_JS(void, host_servo, (int pin, int degrees), { Module.host.servo(pin, degrees); });
EM_JS(void, host_fatal, (const char *msg), { throw new Error('board: ' + UTF8ToString(msg)); });

// ----------------------------------------------------------------- scheduler
namespace {

const double NEVER = 1e300;
const double LOOP_OVERHEAD_US = 100;  // CPU time of one loop() besides its I2C traffic
const double SEND_CALL_US = 100;      // time esp_now_send() takes to hand over a packet

struct Task {
  emscripten_fiber_t fiber;
  alignas(16) uint8_t stack[16 * 1024];
  uint8_t unwind[8 * 1024];
  double wake = NEVER;
  bool wantsBus = false;
};

emscripten_fiber_t scheduler;
uint8_t schedulerUnwind[8 * 1024];
Task loopTask, wifiTask, timerTask;
Task *const tasks[] = {&wifiTask, &timerTask, &loopTask};  // highest priority first
Task *current = nullptr;
Task *busOwner = nullptr;  // the task drawing on the display, see beginTransmission()
double now = 0;

void switchOut(double wake) {
  if (!current) host_fatal("a wait was called outside a task (from an interrupt or constructor)");
  Task *self = current;
  self->wake = wake;
  emscripten_fiber_swap(&self->fiber, &scheduler);
}

void notify(Task &task) {
  if (task.wake > now) task.wake = now;
}

// Any wait except an I2C transfer: the task is done drawing, so free the bus.
void suspend(double wake) {
  if (busOwner && busOwner == current) {
    busOwner = nullptr;
    for (Task *task : tasks)
      if (task->wantsBus) notify(*task);
  }
  switchOut(wake);
}

void loopTaskMain(void *) {
  setup();
  for (;;) {
    loop();
    suspend(now + LOOP_OVERHEAD_US);
  }
}

// ------------------------------------------------------------------ ESP-NOW
struct RadioEvent {
  bool isReceive;
  uint8_t mac[6];
  std::vector<uint8_t> data;
  esp_now_send_status_t status;
};

std::deque<RadioEvent> radioEvents;
std::vector<std::vector<uint8_t>> peers;
bool espNowReady = false;
esp_now_recv_cb_t onReceive = nullptr;
esp_now_send_cb_t onSent = nullptr;
uint8_t ownMac[6];

bool wifiIdle = false;

void wifiTaskMain(void *) {
  for (;;) {
    wifiIdle = false;
    // Keep draining the queue: events may arrive while a callback is waiting.
    while (!radioEvents.empty()) {
      RadioEvent event = radioEvents.front();
      radioEvents.pop_front();
      if (event.isReceive) {
        if (onReceive) onReceive(event.mac, event.data.data(), event.data.size());
      } else {
        if (onSent) onSent(event.mac, event.status);
      }
    }
    wifiIdle = true;
    suspend(NEVER);
  }
}

// If a callback is mid-delay it finishes first; the queue is drained after it.
void wakeWifiTask() {
  if (wifiIdle) notify(wifiTask);
}

// ---------------------------------------------------------------- esp_timer
std::vector<esp_timer_handle_t> timers;

}  // namespace

struct esp_timer {
  esp_timer_cb_t callback;
  void *arg;
  double period;
  double due;
};

namespace {
void timerTaskMain(void *) {
  for (;;) {
    double next = NEVER;
    for (size_t i = 0; i < timers.size(); i++) {
      esp_timer *timer = timers[i];
      if (timer->due <= now) {
        timer->due = now + timer->period;
        timer->callback(timer->arg);
      }
      next = min(next, timer->due);
    }
    suspend(next);
  }
}
}  // namespace

esp_err_t esp_timer_create(const esp_timer_create_args_t *args, esp_timer_handle_t *out) {
  *out = new esp_timer{args->callback, args->arg, 0, NEVER};
  timers.push_back(*out);
  return ESP_OK;
}
esp_err_t esp_timer_start_periodic(esp_timer_handle_t timer, uint64_t period) {
  timer->period = period;
  timer->due = now + period;
  notify(timerTask);
  return ESP_OK;
}
esp_err_t esp_timer_stop(esp_timer_handle_t timer) {
  timer->due = NEVER;
  return ESP_OK;
}
esp_err_t esp_timer_delete(esp_timer_handle_t timer) {
  timers.erase(std::remove(timers.begin(), timers.end(), timer), timers.end());
  delete timer;
  return ESP_OK;
}

// --------------------------------------------------------------- time, GPIO
unsigned long millis() { return (unsigned long)(uint64_t)(now / 1000); }
unsigned long micros() { return (unsigned long)(uint64_t)now; }
void delay(uint32_t ms) { suspend(now + ms * 1000.0); }
void delayMicroseconds(uint32_t us) { suspend(now + us); }
void yield() { suspend(now + 1); }

namespace {
const int PIN_COUNT = 40;
struct Pin {
  // Every input in this machine idles high, through an internal pull-up or the
  // one on its module.
  uint8_t level = HIGH;
  std::function<void(void)> isr;
  int isrMode = 0;
};
// A function-local static, because sketch globals read pins in constructors.
Pin &pinAt(uint8_t n) {
  static Pin pins[PIN_COUNT];
  if (n >= PIN_COUNT) host_fatal("pin out of range");
  return pins[n];
}
}  // namespace

void pinMode(uint8_t, uint8_t) {}
void digitalWrite(uint8_t pin, uint8_t level) { pinAt(pin).level = level ? HIGH : LOW; }
int digitalRead(uint8_t pin) { return pinAt(pin).level; }
void attachInterrupt(uint8_t pin, std::function<void(void)> isr, int mode) {
  pinAt(pin).isr = isr;
  pinAt(pin).isrMode = mode;
}
void detachInterrupt(uint8_t pin) { pinAt(pin).isr = nullptr; }

// -------------------------------------------------------- random and serial
uint32_t esp_random() { return host_random(); }

HardwareSerial Serial;
size_t HardwareSerial::write(uint8_t c) { return write(&c, 1); }
size_t HardwareSerial::write(const uint8_t *data, size_t len) {
  host_serial(data, len);
  return len;
}

// -------------------------------------------------------- Wi-Fi and ESP-NOW
WiFiClass WiFi;
uint8_t *WiFiClass::macAddress(uint8_t *mac) {
  memcpy(mac, ownMac, 6);
  return mac;
}

esp_err_t esp_now_init() {
  espNowReady = true;
  return ESP_OK;
}
esp_err_t esp_now_register_recv_cb(esp_now_recv_cb_t cb) {
  onReceive = cb;
  return ESP_OK;
}
esp_err_t esp_now_register_send_cb(esp_now_send_cb_t cb) {
  onSent = cb;
  return ESP_OK;
}

static bool isPeer(const uint8_t *mac) {
  for (auto &peer : peers)
    if (memcmp(peer.data(), mac, 6) == 0) return true;
  return false;
}
esp_err_t esp_now_add_peer(const esp_now_peer_info_t *peer) {
  if (!espNowReady) return ESP_ERR_ESPNOW_NOT_INIT;
  if (isPeer(peer->peer_addr)) return ESP_ERR_ESPNOW_EXIST;
  peers.emplace_back(peer->peer_addr, peer->peer_addr + 6);
  return ESP_OK;
}

// The firmware retries until it gets ESP_OK, so an error here must mean a real
// mistake. It would repeat forever; each try waits, so the page cannot hang.
esp_err_t esp_now_send(const uint8_t *mac, const uint8_t *data, size_t len) {
  esp_err_t result = ESP_OK;
  if (!espNowReady) result = ESP_ERR_ESPNOW_NOT_INIT;
  else if (len > ESP_NOW_MAX_DATA_LEN) result = ESP_ERR_ESPNOW_ARG;
  else if (!isPeer(mac)) result = ESP_ERR_ESPNOW_NOT_FOUND;
  else host_radio_send(mac, data, len);
  suspend(now + SEND_CALL_US);
  return result;
}

// --------------------------------------------------------------- I2C, servo
TwoWire Wire;
SPIClass SPI;

// The creditor draws from two tasks. The ESP32 driver locks the bus per transfer,
// so on the hardware two frames can interleave, and in the worst case a split
// command shifts the image until reboot. Here a task keeps the bus until it
// finishes its frame, so frames are always whole.
void TwoWire::beginTransmission(uint8_t address) {
  if (!current) host_fatal("I2C used outside a task");
  while (busOwner && busOwner != current) {
    current->wantsBus = true;
    switchOut(NEVER);
  }
  current->wantsBus = false;
  busOwner = current;
  address_ = address;
  txLen_ = 0;
}
size_t TwoWire::write(uint8_t b) {
  if (txLen_ >= sizeof(tx_)) return 0;
  tx_[txLen_++] = b;
  return 1;
}
size_t TwoWire::write(const uint8_t *data, size_t len) {
  size_t n = 0;
  while (n < len && write(data[n])) n++;
  return n;
}
uint8_t TwoWire::endTransmission(bool) {
  if (address_ != 0x3C) return 2;  // nothing else answers on this bus
  chip_i2c_write(tx_, txLen_);
  // Address byte plus data, 9 clocks each, plus start and stop.
  switchOut(now + ((txLen_ + 1) * 9 + 2) * 1e6 / clock_);
  return 0;
}

int Servo::attach(int pin) {
  pin_ = pin;
  return 1;
}
void Servo::write(int degrees) {
  degrees_ = constrain(degrees, 0, 180);
  if (attached()) host_servo(pin_, degrees_);
}

// -------------------------------------------------------------- host exports
extern "C" {

EMSCRIPTEN_KEEPALIVE void board_boot(const uint8_t *mac) {
  memcpy(ownMac, mac, 6);
  emscripten_fiber_init_from_current_context(&scheduler, schedulerUnwind, sizeof schedulerUnwind);
  struct { Task *task; em_arg_callback_func main; } entries[] = {
      {&loopTask, loopTaskMain}, {&wifiTask, wifiTaskMain}, {&timerTask, timerTaskMain}};
  for (auto &e : entries) {
    emscripten_fiber_init(&e.task->fiber, e.main, nullptr, e.task->stack, sizeof e.task->stack,
                          e.task->unwind, sizeof e.task->unwind);
    e.task->wake = 0;
  }
}

// Returns nothing useful: a fiber switch unwinds this call, so results are read
// afterwards with board_next_wake().
EMSCRIPTEN_KEEPALIVE void board_run(double time) {
  now = time;
  for (;;) {
    Task *due = nullptr;
    for (Task *task : tasks)
      if (task->wake <= now && (!due || task->wake < due->wake)) due = task;
    if (!due) return;
    current = due;
    emscripten_fiber_swap(&scheduler, &due->fiber);
    current = nullptr;
  }
}

EMSCRIPTEN_KEEPALIVE double board_next_wake() {
  double next = NEVER;
  for (Task *task : tasks) next = min(next, task->wake);
  return next;
}

// The functions below run between board_run() calls, like hardware events.
EMSCRIPTEN_KEEPALIVE void board_set_pin(double time, int n, int level) {
  now = time;
  Pin &pin = pinAt(n);
  if (pin.level == level) return;
  pin.level = level;
  if (pin.isr && (pin.isrMode & (level ? RISING : FALLING))) pin.isr();
}

EMSCRIPTEN_KEEPALIVE void board_radio_receive(double time, const uint8_t *mac, const uint8_t *data, int len) {
  now = time;
  RadioEvent event{true, {}, std::vector<uint8_t>(data, data + len), ESP_NOW_SEND_SUCCESS};
  memcpy(event.mac, mac, 6);
  radioEvents.push_back(event);
  wakeWifiTask();
}

EMSCRIPTEN_KEEPALIVE void board_radio_sent(double time, const uint8_t *mac, int ok) {
  now = time;
  RadioEvent event{false, {}, {}, ok ? ESP_NOW_SEND_SUCCESS : ESP_NOW_SEND_FAIL};
  memcpy(event.mac, mac, 6);
  radioEvents.push_back(event);
  wakeWifiTask();
}

}  // extern "C"
