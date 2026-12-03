# skui build image: Skip toolchain + SDL 3 + ANGLE, installed by
# scripts/install-deps.sh, then ruidemo and rtuidemo built in release mode.
# Rendering in the container is software (Mesa llvmpipe under ANGLE) on Xvfb.
#
# Build (from the skui root):
#   docker build -t skui .
#   docker build --build-arg SKIP_REF=<branch> --build-arg SKIP_REPO=<url> -t skui .
# Run:
#   docker run --rm -it skui rtuidemo dashboard
#   docker run --rm skui xvfb-run -a ruidemo breakout
# With the host X server:
#   docker run --rm -e DISPLAY -v /tmp/.X11-unix:/tmp/.X11-unix skui ruidemo breakout

FROM ubuntu:24.04

ARG SKIP_REPO=https://github.com/SkipLabs/skip.git
ARG SKIP_REF=main
ARG SKIP_STAGE=1

ENV DEBIAN_FRONTEND=noninteractive \
    PREFIX=/opt \
    SKIP_DIR=/opt/skip-src

# Dependencies first, in their own layers, so that source changes do not
# rebuild the toolchain.
COPY scripts/install-deps.sh /skui/scripts/install-deps.sh
RUN /skui/scripts/install-deps.sh system \
    && rm -rf /var/lib/apt/lists/*
RUN SKIP_REPO=${SKIP_REPO} SKIP_REF=${SKIP_REF} SKIP_STAGE=${SKIP_STAGE} \
    /skui/scripts/install-deps.sh skip \
    && make -C /opt/skip-src/skiplang/compiler clean \
    && rm -rf /var/lib/apt/lists/*
RUN /skui/scripts/install-deps.sh sdl3 angle env

ENV PATH=/opt/skip/bin:/skui/bin:${PATH} \
    SKUI_SDL3_DIR=/opt/sdl3 \
    SKUI_ANGLE_DIR=/opt/angle \
    PKG_CONFIG_PATH=/opt/sdl3/lib/pkgconfig \
    LD_LIBRARY_PATH=/opt/sdl3/lib

COPY . /skui
WORKDIR /skui

RUN skargo build --manifest-path rui/examples/Skargo.toml --release \
    && skargo build --manifest-path rtui/Skargo.toml --release --bin rtuidemo \
    && mkdir -p /skui/bin \
    && ln -s /skui/rui/examples/target/host/release/ruidemo /skui/bin/ruidemo \
    && ln -s /skui/rtui/target/host/release/rtuidemo /skui/bin/rtuidemo

CMD ["bash"]
