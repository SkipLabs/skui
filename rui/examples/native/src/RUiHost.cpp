// SDL 3 + ANGLE host bridge for the RUi interactive examples (`ruidemo`).
// Translates window/pointer/wheel/keyboard events into RUi's ordered event
// dispatch and renders RUi's sorted draw list via GLRender.DrawList.
#include "SDLWindow.h"
#include <cmath>
#include <iostream>

#define TXT(from, to) std::string to(from, SKIP_String_byteSize(from))

extern "C" {
uint32_t SKIP_String_byteSize(char *str);
char *sk_string_create(const char *buffer, uint32_t size);

void *SKIP_new_Obstack();
void SKIP_destroy_Obstack(void *saved);

void SKIP_RUiDemo_init(uint64_t demoId, uint64_t width, uint64_t height);
void SKIP_RUiDemo_frame(uint32_t ctxId, uint64_t width, uint64_t height,
                        uint32_t ratio, uint32_t frames, double nowMs);
void SKIP_RUiDemo_resize(uint64_t width, uint64_t height);
void SKIP_RUiDemo_pointerMove(double x, double y);
void SKIP_RUiDemo_pointerButton(double x, double y, uint32_t button,
                                bool pressed);
void SKIP_RUiDemo_pointerWheel(double x, double y, double deltaY);
void SKIP_RUiDemo_keyDown(char *code, bool shift, bool ctrl, bool alt,
                          bool meta);
void SKIP_RUiDemo_textInput(char *text);
}

namespace {

// Each call into Skip runs in its own obstack, destroyed on return: the demo
// state lives in the global SKStore context, as in sdl/app/App.cpp.
template <typename F> void withObstack(F f) {
  void *obstack = SKIP_new_Obstack();
  f();
  SKIP_destroy_Obstack(obstack);
}

class RUiHandler : public skui::EventHandler {
public:
  explicit RUiHandler(uint64_t demoId) : demoId(demoId) {}

  void performFrame(uint32_t wId, uint32_t width, uint32_t height,
                    uint32_t ratio, uint32_t frames) override {
    if (!initialized) {
      withObstack([&] { SKIP_RUiDemo_init(demoId, width, height); });
      initialized = true;
    }
    double nowMs = (double)SDL_GetTicks();
    withObstack(
        [&] { SKIP_RUiDemo_frame(wId, width, height, ratio, frames, nowMs); });
  }

  void resize(uint32_t /*wId*/, uint32_t width, uint32_t height,
              uint32_t /*ratio*/) override {
    if (initialized) {
      withObstack([&] { SKIP_RUiDemo_resize(width, height); });
    }
  }

  void mouseLocation(uint32_t /*wId*/, float x, float y) override {
    lastX = x;
    lastY = y;
    if (initialized) {
      withObstack([&] { SKIP_RUiDemo_pointerMove(x, y); });
    }
  }

  void mouseButton(uint32_t /*wId*/, uint32_t button, bool pressed) override {
    if (!initialized) {
      return;
    }
    if (button == 4 || button == 5) {
      if (pressed) {
        double dy = (button == 4) ? -36.0 : 36.0;
        withObstack([&] { SKIP_RUiDemo_pointerWheel(lastX, lastY, dy); });
      }
      return;
    }
    withObstack(
        [&] { SKIP_RUiDemo_pointerButton(lastX, lastY, button, pressed); });
  }

  void keyPressed(uint32_t /*wId*/, const std::string &code,
                  const std::string &symbol, const std::string &text,
                  SDL_Keymod mod) override {
    if (!initialized) {
      return;
    }
    bool shift = (mod & SDL_KMOD_SHIFT) != 0;
    bool ctrl = (mod & SDL_KMOD_CTRL) != 0;
    bool alt = (mod & SDL_KMOD_ALT) != 0;
    bool meta = (mod & SDL_KMOD_GUI) != 0;
    if (!text.empty() && !ctrl && !alt && !meta) {
      withObstack([&] {
        char *skText = sk_string_create(text.c_str(), (uint32_t)text.size());
        SKIP_RUiDemo_textInput(skText);
      });
      return;
    }
    const std::string &keyName = symbol.empty() ? code : symbol;
    withObstack([&] {
      char *skCode =
          sk_string_create(keyName.c_str(), (uint32_t)keyName.size());
      SKIP_RUiDemo_keyDown(skCode, shift, ctrl, alt, meta);
    });
  }

  void textInput(uint32_t /*wId*/, const std::string &text) override {
    if (!initialized || text.empty()) {
      return;
    }
    withObstack([&] {
      char *skText = sk_string_create(text.c_str(), (uint32_t)text.size());
      SKIP_RUiDemo_textInput(skText);
    });
  }

private:
  uint64_t demoId;
  bool initialized = false;
  double lastX = 0.0;
  double lastY = 0.0;
};

} // namespace

extern "C" {
void SKIP_RUiDemo_run(uint64_t demoId, uint64_t width, uint64_t height,
                      char *skTitle) {
  TXT(skTitle, title);
  try {
    skui::initialize();
    uint32_t w = (uint32_t)width;
    uint32_t h = (uint32_t)height;
    if (w == 0 || h == 0) {
      SDL_DisplayID display = SDL_GetPrimaryDisplay();
      SDL_Rect bounds;
      if (SDL_GetDisplayBounds(display, &bounds) && bounds.w > 0 &&
          bounds.h > 0) {
        float scale = SDL_GetDisplayContentScale(display);
        if (scale <= 0.0f) {
          scale = 1.0f;
        }
        if (w == 0) {
          w = (uint32_t)std::floor(bounds.w / scale);
        }
        if (h == 0) {
          h = (uint32_t)std::floor(bounds.h / scale);
        }
      }
    }
    RUiHandler handler(demoId);
    skui::WindowOptions options;
    options.wId = 0;
    options.title = title;
    options.width = w;
    options.height = h;
    options.framePerSecond = 60;
    skui::Window window(options, &handler);
    skui::run([](uint32_t, uint32_t, uint32_t) {});
  } catch (const std::exception &e) {
    std::cerr << e.what() << std::endl;
  }
}
}
