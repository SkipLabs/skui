#!/usr/bin/env bash
# Installs everything needed to build and run skui on Ubuntu 24.04 (Debian
# based distributions should work too):
#
#   1. System packages (build tools, X11/Wayland headers for SDL 3, Xvfb).
#   2. The Skip toolchain (LLVM 20 + skc/skargo/skfmt built from source), and
#      the `skip` symlink at the root of skui that the Skargo.toml files use.
#   3. SDL 3, built from source (Ubuntu 24.04 has no SDL 3 package).
#   4. ANGLE (libEGL/libGLESv2 + headers), from prebuilt archives.
#   5. An env file to source: PATH, SKUI_SDL3_DIR, SKUI_ANGLE_DIR.
#
# Usage:
#   scripts/install-deps.sh [step...]
# Steps: system skip sdl3 angle env (default: all, in that order).
# Every step is skipped when its result is already installed.
#
# Settings (environment variables):
#   PREFIX      install root for SDL 3, ANGLE and the Skip toolchain
#               (default: /opt; $HOME/opt works without root for those steps)
#   SKIP_DIR    Skip repository checkout; cloned there if missing
#               (default: $PREFIX/skip-src; reused as is if it already exists)
#   SKIP_REPO   Skip repository to clone (default: SkipLabs/skip on GitHub)
#   SKIP_REF    branch or tag to clone (default: main)
#   SKIP_STAGE  compiler stage to build: 1 = current sources (default),
#               0 = bootstrap compiler only (faster, may be too old)
#   ENV_FILE    env file written by the `env` step (default: $PREFIX/skui-env.sh)

set -euo pipefail

SKUI_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." &>/dev/null && pwd)
PREFIX=${PREFIX:-/opt}
SKIP_DIR=${SKIP_DIR:-$PREFIX/skip-src}
SKIP_REPO=${SKIP_REPO:-https://github.com/SkipLabs/skip.git}
SKIP_REF=${SKIP_REF:-main}
SKIP_STAGE=${SKIP_STAGE:-1}
ENV_FILE=${ENV_FILE:-$PREFIX/skui-env.sh}

SDL_VERSION=3.4.20
SDL_SHA256=f3bb06f55bed9557227a700af2ea62e49497ebdf58037732a731a5fb3ef8581f
ANGLE_RELEASE=chromium-7151
ANGLE_SHA256_X86_64=9828dd93937bae077d3459c02b7db27dae9465590dd0e22c4f8a2ab1ff7da33c
ANGLE_SHA256_AARCH64=da9c2c2c90deaf0becd08f253ed51cdde689269f28443a857e2209b21a3b0bc2

log() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }

# Runs a command as root: directly when already root, through sudo otherwise.
as_root() {
  if [ "$(id -u)" -eq 0 ]; then "$@"; else sudo "$@"; fi
}

# Runs a command with write access to $PREFIX (root only when needed).
as_prefix_owner() {
  if mkdir -p "$PREFIX" 2>/dev/null && [ -w "$PREFIX" ]; then "$@"; else as_root "$@"; fi
}

step_system() {
  log "System packages"
  export DEBIAN_FRONTEND=noninteractive
  as_root apt-get update
  as_root apt-get install -y --no-install-recommends \
    ca-certificates curl wget git make gawk file automake \
    build-essential cmake ninja-build pkg-config \
    libx11-dev libxext-dev libxrandr-dev libxcursor-dev libxfixes-dev \
    libxi-dev libxss-dev libxtst-dev libxkbcommon-dev \
    libwayland-dev wayland-protocols libdecor-0-dev \
    libegl-dev libgles-dev libdrm-dev libgbm-dev \
    libdbus-1-dev libibus-1.0-dev libudev-dev \
    libgl1-mesa-dri xvfb xauth
}

step_skip() {
  if [ ! -d "$SKIP_DIR/skiplang" ]; then
    log "Cloning Skip ($SKIP_REPO @ $SKIP_REF) into $SKIP_DIR"
    as_prefix_owner mkdir -p "$(dirname "$SKIP_DIR")"
    as_prefix_owner git clone --depth 1 --recursive --branch "$SKIP_REF" "$SKIP_REPO" "$SKIP_DIR"
    as_prefix_owner chown -R "$(id -u):$(id -g)" "$SKIP_DIR"
  else
    log "Using the Skip checkout in $SKIP_DIR"
  fi

  # skui's Skargo.toml files reference ../skip/skiplang/{prelude,cli,sktest}.
  if [ ! -e "$SKUI_DIR/skip" ]; then
    ln -s "$(realpath "$SKIP_DIR")" "$SKUI_DIR/skip"
  fi

  if [ -x "$PREFIX/skip/bin/skc" ] && [ -x "$PREFIX/skip/bin/skargo" ]; then
    log "Skip toolchain already installed in $PREFIX/skip"
    return
  fi

  log "LLVM 20 (Skip's apt-install.sh)"
  as_root "$SKIP_DIR/bin/apt-install.sh" skiplang-build-deps

  log "Building the Skip toolchain (stage $SKIP_STAGE), this takes a while"
  make -C "$SKIP_DIR/skiplang/compiler" STAGE="$SKIP_STAGE"
  as_prefix_owner make -C "$SKIP_DIR/skiplang/compiler" STAGE="$SKIP_STAGE" \
    install prefix="$PREFIX/skip"
}

step_sdl3() {
  if [ -f "$PREFIX/sdl3/include/SDL3/SDL.h" ]; then
    log "SDL 3 already installed in $PREFIX/sdl3"
    return
  fi
  log "SDL $SDL_VERSION -> $PREFIX/sdl3"
  tmp=$(mktemp -d)
  curl -fsSL -o "$tmp/sdl.tar.gz" \
    "https://github.com/libsdl-org/SDL/releases/download/release-${SDL_VERSION}/SDL3-${SDL_VERSION}.tar.gz"
  echo "${SDL_SHA256}  $tmp/sdl.tar.gz" | sha256sum -c -
  tar xzf "$tmp/sdl.tar.gz" -C "$tmp"
  cmake -S "$tmp/SDL3-${SDL_VERSION}" -B "$tmp/build" -G Ninja \
    -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX="$PREFIX/sdl3" \
    -DSDL_TESTS=OFF -DSDL_EXAMPLES=OFF -DSDL_TEST_LIBRARY=OFF
  ninja -C "$tmp/build"
  as_prefix_owner ninja -C "$tmp/build" install
  rm -rf "$tmp"
}

step_angle() {
  if [ -f "$PREFIX/angle/lib/libEGL.so" ]; then
    log "ANGLE already installed in $PREFIX/angle"
    return
  fi
  arch=$(uname -m)
  case "$arch" in
    x86_64) sha=$ANGLE_SHA256_X86_64 ;;
    aarch64) sha=$ANGLE_SHA256_AARCH64 ;;
    *) echo "No ANGLE build for $arch" >&2; exit 1 ;;
  esac
  log "ANGLE $ANGLE_RELEASE ($arch) -> $PREFIX/angle"
  tmp=$(mktemp -d)
  curl -fsSL -o "$tmp/angle.tar.gz" \
    "https://github.com/kubuszok/sge-angle-natives/releases/download/${ANGLE_RELEASE}/angle-linux-${arch}.tar.gz"
  echo "${sha}  $tmp/angle.tar.gz" | sha256sum -c -
  as_prefix_owner mkdir -p "$PREFIX/angle"
  as_prefix_owner tar xzf "$tmp/angle.tar.gz" -C "$PREFIX/angle"
  rm -rf "$tmp"
}

step_env() {
  log "Writing $ENV_FILE"
  as_prefix_owner tee "$ENV_FILE" >/dev/null <<EOF
# skui build environment (generated by scripts/install-deps.sh).
export PATH="$PREFIX/skip/bin:\$PATH"
export SKUI_SDL3_DIR="$PREFIX/sdl3"
export SKUI_ANGLE_DIR="$PREFIX/angle"
export PKG_CONFIG_PATH="$PREFIX/sdl3/lib/pkgconfig\${PKG_CONFIG_PATH:+:\$PKG_CONFIG_PATH}"
export LD_LIBRARY_PATH="$PREFIX/sdl3/lib\${LD_LIBRARY_PATH:+:\$LD_LIBRARY_PATH}"
EOF
  echo "Run: source $ENV_FILE"
}

steps=("$@")
[ ${#steps[@]} -eq 0 ] && steps=(system skip sdl3 angle env)
for s in "${steps[@]}"; do
  case "$s" in
    system | skip | sdl3 | angle | env) "step_$s" ;;
    *) echo "Unknown step: $s (system skip sdl3 angle env)" >&2; exit 1 ;;
  esac
done
log "Done"
