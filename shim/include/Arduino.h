// Arduino core for the simulator: same API as arduino-esp32 2.0.x, backed by
// the cooperative scheduler in board.cpp instead of real hardware.
#pragma once

#include <math.h>
#include <stdarg.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "esp_system.h"
#include "esp32-hal-log.h"
#include "esp_timer.h"
#include "pgmspace.h"

#define ESP_ARDUINO_VERSION_VAL(major, minor, patch) (((major) << 16) | ((minor) << 8) | (patch))
#define ESP_ARDUINO_VERSION ESP_ARDUINO_VERSION_VAL(2, 0, 14)

#define IRAM_ATTR
#define ICACHE_RAM_ATTR
#define ARDUINO_ISR_ATTR

#define LOW 0x0
#define HIGH 0x1

#define INPUT 0x01
#define OUTPUT 0x03
#define PULLUP 0x04
#define INPUT_PULLUP 0x05
#define PULLDOWN 0x08
#define INPUT_PULLDOWN 0x09

#define RISING 0x01
#define FALLING 0x02
#define CHANGE 0x03

#define LSBFIRST 0
#define MSBFIRST 1

#define digitalPinToInterrupt(p) (p)
#define bitRead(value, bit) (((value) >> (bit)) & 0x01)
#define constrain(amt, low, high) ((amt) < (low) ? (low) : ((amt) > (high) ? (high) : (amt)))
#define _BV(b) (1UL << (b))

typedef bool boolean;
typedef uint8_t byte;

#ifdef __cplusplus
extern "C" {
#endif
unsigned long millis(void);
unsigned long micros(void);
void delay(uint32_t ms);
void delayMicroseconds(uint32_t us);
void yield(void);
void pinMode(uint8_t pin, uint8_t mode);
void digitalWrite(uint8_t pin, uint8_t level);
int digitalRead(uint8_t pin);
void detachInterrupt(uint8_t pin);
#ifdef __cplusplus
}

#include <algorithm>
#include <functional>
using std::max;
using std::min;

#include "Print.h"
#include "WString.h"

void attachInterrupt(uint8_t pin, std::function<void(void)> isr, int mode);

long random(long howbig);
long random(long howsmall, long howbig);
void randomSeed(unsigned long seed);
long map(long x, long in_min, long in_max, long out_min, long out_max);

class HardwareSerial : public Print {
 public:
  void begin(unsigned long) {}
  size_t write(uint8_t c) override;
  size_t write(const uint8_t *data, size_t len) override;
  using Print::write;
};
extern HardwareSerial Serial;

void setup();
void loop();
#endif
