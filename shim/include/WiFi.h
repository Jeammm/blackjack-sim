#pragma once
#include "Arduino.h"
typedef enum { WIFI_OFF, WIFI_STA, WIFI_AP } wifi_mode_t;
class WiFiClass {
 public:
  bool mode(wifi_mode_t) { return true; }
  uint8_t *macAddress(uint8_t *mac);
};
extern WiFiClass WiFi;
