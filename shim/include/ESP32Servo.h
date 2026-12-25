#pragma once
#include "Arduino.h"
class Servo {
 public:
  int attach(int pin);
  void detach() { pin_ = -1; }
  void write(int degrees);
  int read() { return degrees_; }
  bool attached() { return pin_ >= 0; }

 private:
  int pin_ = -1;
  int degrees_ = 0;
};
