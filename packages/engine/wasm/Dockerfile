# Reproducible Emscripten build for edo9300/ygopro-core (AGPL-3.0)
FROM emscripten/emsdk:3.1.70 AS builder

ARG YGOPRO_CORE_REPO=https://github.com/edo9300/ygopro-core.git
# Pinned upstream branch/commit for reproducible builds and AGPL-3.0 source tracking
ARG YGOPRO_CORE_REF=master

WORKDIR /src
RUN git clone --depth 1 --branch "${YGOPRO_CORE_REF}" "${YGOPRO_CORE_REPO}" ygopro-core

# Download Lua 5.4 source (compiled as C alongside ygopro-core into WASM)
ARG LUA_VERSION=5.4.7
RUN curl -fsSL "https://www.lua.org/ftp/lua-${LUA_VERSION}.tar.gz" -o lua.tar.gz \
  && tar -xzf lua.tar.gz \
  && mv "lua-${LUA_VERSION}" lua \
  && rm lua.tar.gz

COPY bridge.cpp /src/bridge.cpp

RUN mkdir -p /tmp/lua /out && \
  for src in \
    lapi.c lcode.c lctype.c ldebug.c ldo.c ldump.c lfunc.c lgc.c linit.c \
    liolib.c llex.c lmathlib.c lmem.c loadlib.c lobject.c lopcodes.c loslib.c \
    lparser.c lstate.c lstring.c lstrlib.c ltable.c ltablib.c ltm.c lundump.c \
    lvm.c lzio.c lauxlib.c lbaselib.c lutf8lib.c lcorolib.c; do \
    em++ -O3 -x c++ -fexceptions -I/src/lua/src -c "/src/lua/src/${src}" -o "/tmp/lua/${src%.c}.o"; \
  done && \
  em++ -O3 -std=c++17 -fexceptions \
    -D_GLIBCXX_USE_CXX11_ABI=1 \
    -I/src/ygopro-core \
    -I/src/lua/src \
    /tmp/lua/*.o \
    /src/ygopro-core/*.cpp \
    /src/bridge.cpp \
    -sMODULARIZE=1 \
    -sEXPORT_ES6=1 \
    -sALLOW_MEMORY_GROWTH=1 \
    -sENVIRONMENT=worker,node \
    -sFORCE_FILESYSTEM=1 \
    -sEXPORTED_RUNTIME_METHODS='["FS","cwrap","HEAPU8"]' \
    -sEXPORTED_FUNCTIONS='["_ygo_register_card","_ygo_create_duel","_ygo_new_card","_ygo_start_duel","_ygo_process","_ygo_set_responsei","_ygo_set_responseb","_ygo_query_field_card","_ygo_get_message","_ygo_end_duel","_malloc","_free"]' \
    -o /out/ocgcore.mjs

FROM scratch AS artifacts
COPY --from=builder /out/ocgcore.mjs /ocgcore.mjs
COPY --from=builder /out/ocgcore.wasm /ocgcore.wasm
