#pragma once
#include <stdint.h>

// Feeds one I2C transfer to the display chip (ssd1306_chip.cpp).
void chip_i2c_write(const uint8_t *data, int len);
