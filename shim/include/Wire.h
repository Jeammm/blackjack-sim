#pragma once
#include "Arduino.h"
#define I2C_BUFFER_LENGTH 128
class TwoWire {
 public:
  bool begin() { return true; }
  // Same rule as the ESP32 core. It matters: the firmware's deprecated display
  // constructor never sets a speed, so the library asks for 0 Hz and the machine
  // runs its screens at 100 kHz, about 20 frames per second.
  bool setClock(uint32_t hz) {
    clock_ = hz == 0 ? 100000 : min(hz, (uint32_t)1000000);
    return true;
  }
  void beginTransmission(uint8_t address);
  size_t write(uint8_t b);
  size_t write(const uint8_t *data, size_t len);
  uint8_t endTransmission(bool stop = true);

 private:
  uint32_t clock_ = 100000;
  uint8_t address_ = 0;
  uint8_t tx_[I2C_BUFFER_LENGTH];
  size_t txLen_ = 0;
};
extern TwoWire Wire;
