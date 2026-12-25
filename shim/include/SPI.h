// Declarations only: the display library mentions SPI, but every board uses I2C.
#pragma once
#include "Arduino.h"
#define SPI_LSBFIRST 0
#define SPI_MSBFIRST 1
#define SPI_MODE0 0
#define SPI_HAS_TRANSACTION 1
struct SPISettings {
  SPISettings(uint32_t = 0, uint8_t = 0, uint8_t = 0) {}
};
class SPIClass {
 public:
  void begin() {}
  void beginTransaction(SPISettings) {}
  void endTransaction() {}
  uint8_t transfer(uint8_t) { return 0; }
};
extern SPIClass SPI;
