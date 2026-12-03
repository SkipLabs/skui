// POSIX terminal host bridge for RTui (`skui_rtui`).
// Handles raw mode (termios), alternate screen, SIGWINCH resize, SGR mouse
// tracking (press/release/move/wheel), bracketed paste, VT/CSI/SS3 keyboard
// decoding, OSC 52 clipboard, poll()-based zero-idle-CPU event waiting, and
// guaranteed terminal restoration on exit or signal.

#define _POSIX_C_SOURCE 200809L

#include <errno.h>
#include <poll.h>
#include <signal.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <termios.h>
#include <time.h>
#include <unistd.h>

extern uint32_t SKIP_String_byteSize(char *str);
extern char *sk_string_create(const char *buffer, uint32_t size);

static struct termios g_orig_termios;
static bool g_raw_active = false;
static volatile sig_atomic_t g_winch_flag = 0;
static volatile sig_atomic_t g_quit_flag = 0;

static void write_all(int fd, const char *buf, size_t len) {
  size_t off = 0;
  while (off < len) {
    ssize_t n = write(fd, buf + off, len - off);
    if (n > 0) {
      off += (size_t)n;
    } else if (n < 0 && errno == EINTR) {
      continue;
    } else {
      break;
    }
  }
}

static void rtui_restore_terminal(void) {
  if (!g_raw_active) {
    return;
  }
  g_raw_active = false;
  // Reset attributes, disable mouse + bracketed paste, show cursor, leave alt screen.
  const char *teardown =
      "\x1b[0m\x1b[?1003l\x1b[?1006l\x1b[?2004l\x1b[?25h\x1b[?1049l";
  write_all(STDOUT_FILENO, teardown, strlen(teardown));
  tcsetattr(STDIN_FILENO, TCSAFLUSH, &g_orig_termios);
}

static void handle_sigwinch(int sig) {
  (void)sig;
  g_winch_flag = 1;
}

static void handle_fatal_signal(int sig) {
  rtui_restore_terminal();
  signal(sig, SIG_DFL);
  raise(sig);
}

static void handle_sigterm(int sig) {
  (void)sig;
  g_quit_flag = 1;
}

static char *make_sk_str(const char *s) {
  return sk_string_create(s, (uint32_t)strlen(s));
}

// JSON-escapes `src` (of length `len`) into `dst` (capacity `cap`).
static size_t json_escape(const char *src, size_t len, char *dst, size_t cap) {
  size_t o = 0;
  for (size_t i = 0; i < len && o + 6 < cap; i++) {
    unsigned char c = (unsigned char)src[i];
    if (c == '"' || c == '\\') {
      dst[o++] = '\\';
      dst[o++] = (char)c;
    } else if (c == '\n') {
      dst[o++] = '\\';
      dst[o++] = 'n';
    } else if (c == '\r') {
      dst[o++] = '\\';
      dst[o++] = 'r';
    } else if (c == '\t') {
      dst[o++] = '\\';
      dst[o++] = 't';
    } else if (c < 0x20) {
      o += (size_t)snprintf(dst + o, cap - o, "\\u%04x", c);
    } else {
      dst[o++] = (char)c;
    }
  }
  if (o < cap) dst[o] = '\0';
  return o;
}

// Input ring buffer for partial escape sequences & pastes.
#define IN_BUF_CAP 8192
static unsigned char g_in[IN_BUF_CAP];
static size_t g_in_len = 0;
static bool g_in_paste = false;
static char g_paste_buf[65536];
static size_t g_paste_len = 0;

static void consume_in(size_t n) {
  if (n >= g_in_len) {
    g_in_len = 0;
  } else if (n > 0) {
    memmove(g_in, g_in + n, g_in_len - n);
    g_in_len -= n;
  }
}

static void format_key_event(char *out, size_t cap, const char *key, bool shift,
                             bool ctrl, bool alt) {
  snprintf(out, cap,
           "{\"t\":\"key\",\"k\":\"%s\",\"s\":%s,\"c\":%s,\"a\":%s}", key,
           shift ? "true" : "false", ctrl ? "true" : "false",
           alt ? "true" : "false");
}

// Parses one event from `g_in`. Returns true if an event JSON was written to `out`.
static bool parse_buffered_event(char *out, size_t cap) {
  if (g_in_len == 0) {
    return false;
  }

  // Inside bracketed paste: buffer until \x1b[201~
  if (g_in_paste) {
    const char *end_seq = "\x1b[201~";
    for (size_t i = 0; i + 6 <= g_in_len; i++) {
      if (memcmp(g_in + i, end_seq, 6) == 0) {
        size_t copy_n = i;
        if (g_paste_len + copy_n >= sizeof(g_paste_buf) - 1) {
          copy_n = sizeof(g_paste_buf) - 1 - g_paste_len;
        }
        memcpy(g_paste_buf + g_paste_len, g_in, copy_n);
        g_paste_len += copy_n;
        consume_in(i + 6);
        g_in_paste = false;
        char esc[131072];
        json_escape(g_paste_buf, g_paste_len, esc, sizeof(esc));
        snprintf(out, cap, "{\"t\":\"paste\",\"v\":\"%s\"}", esc);
        g_paste_len = 0;
        return true;
      }
    }
    // Keep last 5 bytes in case \x1b[201~ straddles reads.
    if (g_in_len > 5) {
      size_t take = g_in_len - 5;
      if (g_paste_len + take >= sizeof(g_paste_buf) - 1) {
        take = sizeof(g_paste_buf) - 1 - g_paste_len;
      }
      memcpy(g_paste_buf + g_paste_len, g_in, take);
      g_paste_len += take;
      consume_in(g_in_len - 5);
    }
    return false;
  }

  unsigned char b0 = g_in[0];

  // Escape sequences (CSI / SS3 / Alt+key / bare Escape).
  if (b0 == 0x1b) {
    if (g_in_len == 1) {
      consume_in(1);
      format_key_event(out, cap, "Escape", false, false, false);
      return true;
    }
    unsigned char b1 = g_in[1];
    if (b1 == '[') {
      // Bracketed paste start: \x1b[200~
      if (g_in_len >= 6 && memcmp(g_in, "\x1b[200~", 6) == 0) {
        consume_in(6);
        g_in_paste = true;
        g_paste_len = 0;
        return parse_buffered_event(out, cap);
      }
      // SGR mouse: \x1b[<btn;col;rowM or m
      if (g_in_len >= 3 && g_in[2] == '<') {
        size_t end = 3;
        while (end < g_in_len && g_in[end] != 'M' && g_in[end] != 'm') {
          end++;
        }
        if (end < g_in_len) {
          int btn = 0, col = 1, row = 1;
          char kind = (char)g_in[end];
          char tmp[64];
          size_t n = end - 3;
          if (n >= sizeof(tmp)) n = sizeof(tmp) - 1;
          memcpy(tmp, g_in + 3, n);
          tmp[n] = '\0';
          sscanf(tmp, "%d;%d;%d", &btn, &col, &row);
          consume_in(end + 1);
          snprintf(out, cap,
                   "{\"t\":\"mouse\",\"b\":%d,\"x\":%d,\"y\":%d,\"d\":%s}",
                   btn, col - 1, row - 1, kind == 'M' ? "true" : "false");
          return true;
        }
        return false; // Wait for completion
      }
      // Standard CSI sequence: find final byte 0x40..0x7E.
      size_t end = 2;
      while (end < g_in_len && !(g_in[end] >= 0x40 && g_in[end] <= 0x7e)) {
        end++;
      }
      if (end >= g_in_len) {
        return false;
      }
      unsigned char fin = g_in[end];
      // Parse optional numeric params `p1;p2` for modifiers.
      int p1 = 0, p2 = 0;
      char params[32];
      size_t plen = end - 2;
      if (plen >= sizeof(params)) plen = sizeof(params) - 1;
      memcpy(params, g_in + 2, plen);
      params[plen] = '\0';
      if (plen > 0) {
        sscanf(params, "%d;%d", &p1, &p2);
      }
      consume_in(end + 1);
      int mod = (p2 > 0) ? (p2 - 1) : 0;
      bool sh = (mod & 1) != 0;
      bool al = (mod & 2) != 0;
      bool ct = (mod & 4) != 0;

      const char *kname = NULL;
      switch (fin) {
      case 'A': kname = "ArrowUp"; break;
      case 'B': kname = "ArrowDown"; break;
      case 'C': kname = "ArrowRight"; break;
      case 'D': kname = "ArrowLeft"; break;
      case 'H': kname = "Home"; break;
      case 'F': kname = "End"; break;
      case 'Z': kname = "Tab"; sh = true; break;
      case '~':
        switch (p1) {
        case 1: case 7: kname = "Home"; break;
        case 2: kname = "Insert"; break;
        case 3: kname = "Delete"; break;
        case 4: case 8: kname = "End"; break;
        case 5: kname = "PageUp"; break;
        case 6: kname = "PageDown"; break;
        default: kname = "Unknown"; break;
        }
        break;
      case 'Q': kname = "F2"; break;
      case 'S': kname = "F4"; break;
      default: kname = "Unknown"; break;
      }
      format_key_event(out, cap, kname, sh, ct, al);
      return true;
    } else if (b1 == 'O' && g_in_len >= 3) {
      unsigned char b2 = g_in[2];
      consume_in(3);
      const char *kname = "Unknown";
      if (b2 == 'H') kname = "Home";
      else if (b2 == 'F') kname = "End";
      else if (b2 == 'Q') kname = "F2";
      else if (b2 == 'S') kname = "F4";
      else if (b2 == 'A') kname = "ArrowUp";
      else if (b2 == 'B') kname = "ArrowDown";
      else if (b2 == 'C') kname = "ArrowRight";
      else if (b2 == 'D') kname = "ArrowLeft";
      format_key_event(out, cap, kname, false, false, false);
      return true;
    } else if (b1 >= 0x20 && b1 < 0x7f) {
      char k[2] = {(char)b1, '\0'};
      consume_in(2);
      format_key_event(out, cap, k, false, false, true);
      return true;
    }
    consume_in(1);
    format_key_event(out, cap, "Escape", false, false, false);
    return true;
  }

  // Single control keys.
  if (b0 == '\r' || b0 == '\n') {
    consume_in(1);
    format_key_event(out, cap, "Enter", false, false, false);
    return true;
  }
  if (b0 == '\t') {
    consume_in(1);
    format_key_event(out, cap, "Tab", false, false, false);
    return true;
  }
  if (b0 == 0x7f || b0 == 0x08) {
    consume_in(1);
    format_key_event(out, cap, "Backspace", false, false, false);
    return true;
  }
  if (b0 >= 1 && b0 <= 26) {
    char k[2] = {(char)('a' + (b0 - 1)), '\0'};
    consume_in(1);
    format_key_event(out, cap, k, false, true, false);
    return true;
  }
  if (b0 < 0x20) {
    consume_in(1);
    return parse_buffered_event(out, cap);
  }

  // Printable UTF-8 character sequence (collect one full codepoint).
  size_t seq_len = 1;
  if ((b0 & 0xe0) == 0xc0) seq_len = 2;
  else if ((b0 & 0xf0) == 0xe0) seq_len = 3;
  else if ((b0 & 0xf8) == 0xf0) seq_len = 4;
  if (seq_len > g_in_len) {
    return false;
  }
  char esc[32];
  json_escape((const char *)g_in, seq_len, esc, sizeof(esc));
  consume_in(seq_len);
  snprintf(out, cap, "{\"t\":\"text\",\"v\":\"%s\"}", esc);
  return true;
}

int64_t SKIP_RTui_init(void) {
  if (!isatty(STDIN_FILENO) || !isatty(STDOUT_FILENO)) {
    return 0;
  }
  if (tcgetattr(STDIN_FILENO, &g_orig_termios) != 0) {
    return 0;
  }
  struct termios raw = g_orig_termios;
  raw.c_iflag &= (tcflag_t) ~(BRKINT | ICRNL | INPCK | ISTRIP | IXON);
  raw.c_oflag &= (tcflag_t) ~(OPOST);
  raw.c_cflag |= (CS8);
  raw.c_lflag &= (tcflag_t) ~(ECHO | ICANON | IEXTEN | ISIG);
  raw.c_cc[VMIN] = 0;
  raw.c_cc[VTIME] = 0;
  if (tcsetattr(STDIN_FILENO, TCSAFLUSH, &raw) != 0) {
    return 0;
  }
  g_raw_active = true;
  atexit(rtui_restore_terminal);

  struct sigaction sa;
  memset(&sa, 0, sizeof(sa));
  sa.sa_handler = handle_sigwinch;
  sigaction(SIGWINCH, &sa, NULL);

  struct sigaction sa_term;
  memset(&sa_term, 0, sizeof(sa_term));
  sa_term.sa_handler = handle_sigterm;
  sigaction(SIGTERM, &sa_term, NULL);

  signal(SIGSEGV, handle_fatal_signal);
  signal(SIGABRT, handle_fatal_signal);

  // Enter alt screen, hide cursor, enable SGR mouse (any-event + SGR ext) & bracketed paste.
  const char *setup =
      "\x1b[?1049h\x1b[?25l\x1b[?1003h\x1b[?1006h\x1b[?2004h\x1b[2J\x1b[H";
  write_all(STDOUT_FILENO, setup, strlen(setup));
  return 1;
}

void SKIP_RTui_shutdown(void) {
  rtui_restore_terminal();
}

int64_t SKIP_RTui_termCols(void) {
  struct winsize ws;
  if (ioctl(STDOUT_FILENO, TIOCGWINSZ, &ws) == 0 && ws.ws_col > 0) {
    return (int64_t)ws.ws_col;
  }
  return 80;
}

int64_t SKIP_RTui_termRows(void) {
  struct winsize ws;
  if (ioctl(STDOUT_FILENO, TIOCGWINSZ, &ws) == 0 && ws.ws_row > 0) {
    return (int64_t)ws.ws_row;
  }
  return 24;
}

double SKIP_RTui_nowMs(void) {
  struct timespec ts;
  clock_gettime(CLOCK_MONOTONIC, &ts);
  return (double)ts.tv_sec * 1000.0 + (double)ts.tv_nsec / 1000000.0;
}

void SKIP_RTui_write(char *skStr) {
  uint32_t len = SKIP_String_byteSize(skStr);
  if (len > 0) {
    write_all(STDOUT_FILENO, skStr, (size_t)len);
  }
}

// Writes text to system clipboard via OSC 52 (works over SSH & tmux).
void SKIP_RTui_copyOsc52(char *skB64) {
  uint32_t len = SKIP_String_byteSize(skB64);
  const char *pfx = "\x1b]52;c;";
  const char *sfx = "\x07";
  write_all(STDOUT_FILENO, pfx, strlen(pfx));
  if (len > 0) {
    write_all(STDOUT_FILENO, skB64, (size_t)len);
  }
  write_all(STDOUT_FILENO, sfx, strlen(sfx));
}

// Waits up to `timeoutMs` (-1 = infinite, 0 = non-blocking) for a terminal event
// and returns a compact JSON string, or "" on timeout.
char *SKIP_RTui_pollEvent(int64_t timeoutMs) {
  static char out[131200];

  if (g_quit_flag) {
    g_quit_flag = 0;
    return make_sk_str("{\"t\":\"quit\"}");
  }
  if (g_winch_flag) {
    g_winch_flag = 0;
    snprintf(out, sizeof(out), "{\"t\":\"resize\",\"w\":%lld,\"h\":%lld}",
             (long long)SKIP_RTui_termCols(), (long long)SKIP_RTui_termRows());
    return make_sk_str(out);
  }

  // Drain any already-buffered bytes first without blocking.
  if (parse_buffered_event(out, sizeof(out))) {
    return make_sk_str(out);
  }

  struct pollfd pfd;
  pfd.fd = STDIN_FILENO;
  pfd.events = POLLIN;
  pfd.revents = 0;
  int ms = (timeoutMs < 0) ? -1 : (int)timeoutMs;
  int rc = poll(&pfd, 1, ms);

  if (g_quit_flag) {
    g_quit_flag = 0;
    return make_sk_str("{\"t\":\"quit\"}");
  }
  if (g_winch_flag) {
    g_winch_flag = 0;
    snprintf(out, sizeof(out), "{\"t\":\"resize\",\"w\":%lld,\"h\":%lld}",
             (long long)SKIP_RTui_termCols(), (long long)SKIP_RTui_termRows());
    return make_sk_str(out);
  }

  if (rc > 0 && (pfd.revents & POLLIN)) {
    if (g_in_len < IN_BUF_CAP) {
      ssize_t n = read(STDIN_FILENO, g_in + g_in_len, IN_BUF_CAP - g_in_len);
      if (n > 0) {
        g_in_len += (size_t)n;
      }
    }
    if (parse_buffered_event(out, sizeof(out))) {
      return make_sk_str(out);
    }
  }

  return make_sk_str("");
}
