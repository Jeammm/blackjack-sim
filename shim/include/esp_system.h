#pragma once
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif
typedef int esp_err_t;
#define ESP_OK 0
#define ESP_FAIL -1
uint32_t esp_random(void);  // hardware entropy; tests swap in a seeded source
#ifdef __cplusplus
}
#endif
