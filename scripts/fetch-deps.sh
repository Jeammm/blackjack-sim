#!/usr/bin/env bash
# Fetches the original firmware and the real Arduino libraries it was written
# against, pinned to releases from when the firmware was written (Feb-Mar 2024).
set -euo pipefail
cd "$(dirname "$0")/.."

fetch() { # dir repo ref commit
  [ -d "$1/.git" ] || git clone -q "https://github.com/$2" "$1"
  git -C "$1" checkout -q "$4"
  echo "$1 @ $3 ($4)"
}
mkdir -p vendor
fetch firmware        Jeammm/bid-leaw-ruay-suay-leaw-kunn main   7b45be04f3b2c577db55c3625bd8439a46e08889
fetch vendor/gfx      adafruit/Adafruit-GFX-Library       1.11.9 126007f2c52d3238b7a1133ec14192c3d1deb8a9
fetch vendor/ssd1306  adafruit/Adafruit_SSD1306           2.5.9  7a4d33ef04a783a57792dde7eaf369267583cd99
fetch vendor/busio    adafruit/Adafruit_BusIO             1.15.0 fc25cd496702d45cf63b86b3b87b870e761a126b
fetch vendor/encoder  MaffooClock/ESP32RotaryEncoder      v1.1.0 023dd476796eb641c200a2e85ffddfd5107be5d3
fetch vendor/ezbutton ArduinoGetStarted/button            v1.0.4 2b2d1200d2bc0c7b28998ba25a32f825175bc3a5

# Only the portable parts of the ESP32 Arduino core (text formatting, random()).
mkdir -p vendor/arduino-esp32
for f in Print.cpp Print.h Printable.h WString.cpp WString.h WMath.cpp stdlib_noniso.c stdlib_noniso.h pgmspace.h; do
  [ -f "vendor/arduino-esp32/$f" ] || curl -sSfo "vendor/arduino-esp32/$f" \
    "https://raw.githubusercontent.com/espressif/arduino-esp32/2.0.14/cores/esp32/$f"
done
echo "vendor/arduino-esp32 @ 2.0.14"

# CC0 photos from Poly Haven for the 3D page: a school canteen and a desk top.
mkdir -p vendor/polyhaven
photo() { [ -f "vendor/polyhaven/$1" ] || curl -sSfo "vendor/polyhaven/$1" "https://dl.polyhaven.org/file/ph-assets/$2"; }
photo room.hdr     HDRIs/hdr/1k/newman_cafeteria_1k.hdr
photo oak_diff.jpg Textures/jpg/1k/oak_veneer_01/oak_veneer_01_diff_1k.jpg
echo "vendor/polyhaven"
