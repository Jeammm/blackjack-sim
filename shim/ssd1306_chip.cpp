// The SSD1306 controller and the glass it drives, fed by raw I2C bytes from the
// real Adafruit_SSD1306 library.
//
// The machine's modules have 64-row glass, but the library's old constructor
// configures them as 128x32 with "sequential" COM pins. On this glass that drives
// every second row, so the image is double height with dark lines between rows,
// exactly as in the photos of the real machine. panel_render() reproduces it.
#include <emscripten.h>
#include <string.h>

#include "board.h"

namespace {

const int WIDTH = 128, GLASS_ROWS = 64, PAGES = 8;

uint8_t gddram[PAGES * WIDTH];
uint8_t glass[GLASS_ROWS * WIDTH];

bool on = false, inverted = false, allOn = false;
bool segRemap = false, comDescending = false, comAlternative = true;
int mux = 63, startLine = 0, offset = 0;
int memoryMode = 2;
int colStart = 0, colEnd = 127, pageStart = 0, pageEnd = 7;
int col = 0, page = 0;
bool dirty = true;

uint8_t command[8];
int commandLen = 0;

int argumentCount(uint8_t c) {
  switch (c) {
    case 0x20: case 0x81: case 0x8D: case 0xA8: case 0xD3:
    case 0xD5: case 0xD9: case 0xDA: case 0xDB: return 1;
    case 0x21: case 0x22: case 0xA3: return 2;
    case 0x29: case 0x2A: return 5;
    case 0x26: case 0x27: return 6;
    default: return 0;
  }
}

void execute() {
  uint8_t c = command[0], a = command[1], b = command[2];
  dirty = true;
  if (c >= 0x40 && c <= 0x7F) startLine = c & 0x3F;
  else if (c >= 0xB0 && c <= 0xB7) page = c & 7;
  else if (c <= 0x0F) col = (col & 0x70) | c;
  else if (c <= 0x1F) col = ((c & 7) << 4) | (col & 0x0F);
  else switch (c) {
    case 0x20: memoryMode = a & 3; break;
    case 0x21: colStart = col = a & 127; colEnd = b & 127; break;
    case 0x22: pageStart = page = a & 7; pageEnd = b & 7; break;
    case 0xA0: case 0xA1: segRemap = c & 1; break;
    case 0xA4: case 0xA5: allOn = c & 1; break;
    case 0xA6: case 0xA7: inverted = c & 1; break;
    case 0xA8: mux = a & 63; break;
    case 0xAE: case 0xAF: on = c & 1; break;
    case 0xC0: case 0xC8: comDescending = c & 8; break;
    case 0xD3: offset = a & 63; break;
    case 0xDA: comAlternative = a & 0x10; break;
    default: break;  // analogue settings and scrolling do not change the image here
  }
}

void writeData(uint8_t value) {
  uint8_t &cell = gddram[page * WIDTH + col];
  if (cell != value) {
    cell = value;
    dirty = true;
  }
  if (memoryMode == 0) {  // horizontal addressing, what the library uses
    if (col++ == colEnd) {
      col = colStart;
      page = page == pageEnd ? pageStart : (page + 1) & 7;
    }
  } else if (memoryMode == 1) {
    if (page++ == pageEnd) {
      page = pageStart;
      col = col == colEnd ? colStart : (col + 1) & 127;
    }
    page &= 7;
  } else {
    col = (col + 1) & 127;
  }
  col &= 127;
}

}  // namespace

void chip_i2c_write(const uint8_t *data, int len) {
  if (len < 1) return;
  if (data[0] == 0x40) {
    for (int i = 1; i < len; i++) writeData(data[i]);
    return;
  }
  for (int i = 1; i < len; i++) {  // control byte 0x00: a stream of commands
    command[commandLen++] = data[i];
    if (commandLen > argumentCount(command[0])) {
      execute();
      commandLen = 0;
    }
  }
}

extern "C" {

EMSCRIPTEN_KEEPALIVE uint8_t *panel_pixels() { return glass; }
EMSCRIPTEN_KEEPALIVE uint8_t *panel_gddram() { return gddram; }

// Redraws the 128x64 glass, top row first, one byte per pixel. Returns whether
// anything changed since the last call.
EMSCRIPTEN_KEEPALIVE int panel_render() {
  if (!dirty) return 0;
  dirty = false;
  memset(glass, 0, sizeof glass);
  if (!on) return 1;
  for (int row = 0; row <= mux; row++) {
    int line = (row + startLine) & 63;
    int com = ((comDescending ? mux - row : row) + offset) & 63;
    // This glass interleaves its rows: even rows are wired to COM0-31 and odd
    // rows to COM32-63. "Alternative" pin mode compensates; "sequential" does not.
    int wire = comAlternative ? com : (com < 32 ? com * 2 : (com - 32) * 2 + 1);
    // The module is mounted with the last COM at the top and SEG127 at the left.
    int y = GLASS_ROWS - 1 - wire;
    for (int x = 0; x < WIDTH; x++) {
      bool lit = allOn || (((gddram[(line >> 3) * WIDTH + x] >> (line & 7)) & 1) != inverted);
      glass[y * WIDTH + (segRemap ? x : WIDTH - 1 - x)] = lit;
    }
  }
  return 1;
}

}  // extern "C"
