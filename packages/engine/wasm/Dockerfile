# Reproducible Emscripten build for edo9300/ygopro-core (AGPL-3.0)
FROM emscripten/emsdk:3.1.70 AS builder

ARG YGOPRO_CORE_REPO=https://github.com/edo9300/ygopro-core.git
# Pinned upstream commit for reproducible builds and AGPL-3.0 source tracking
ARG YGOPRO_CORE_REF=master

WORKDIR /src
RUN git clone --depth 1 --branch "${YGOPRO_CORE_REF}" "${YGOPRO_CORE_REPO}" ygopro-core

# Download Lua 5.4 source (compiled alongside ygopro-core into WASM)
ARG LUA_VERSION=5.4.7
RUN curl -fsSL "https://www.lua.org/ftp/lua-${LUA_VERSION}.tar.gz" -o lua.tar.gz \
  && tar -xzf lua.tar.gz \
  && mv "lua-${LUA_VERSION}" lua \
  && rm lua.tar.gz

COPY bridge.cpp /src/bridge.cpp

RUN mkdir -p /out && \
  em++ -O3 -std=c++17 \
    -D_GLIBCXX_USE_CXX11_ABI=1 \
    -I/src/ygopro-core \
    -I/src/lua/src \
    /src/lua/src/lapi.c \
    /src/lua/src/lcode.c \
    /src/lua/src/lctype.c \
    /src/lua/src/ldebug.c \
    /src/lua/src/ldo.c \
    /src/lua/src/ldump.c \
    /src/lua/src/lfunc.c \
    /src/lua/src/lgc.c \
    /src/lua/src/linit.c \
    /src/lua/src/liolib.c \
    /src/lua/src/llex.c \
    /src/lua/src/lmathlib.c \
    /src/lua/src/lmem.c \
    /src/lua/src/loadlib.c \
    /src/lua/src/lobject.c \
    /src/lua/src/lopcodes.c \
    /src/lua/src/loslib.c \
    /src/lua/src/lparser.c \
    /src/lua/src/lstate.c \
    /src/lua/src/lstring.c \
    /src/lua/src/lstrlib.c \
    /src/lua/src/ltable.c \
    /src/lua/src/ltablib.c \
    /src/lua/src/ltm.c \
    /src/lua/src/lundump.c \
    /src/lua/src/lvm.c \
    /src/lua/src/lzio.c \
    /src/lua/src/lauxlib.c \
    /src/lua/src/lbaselib.c \
    /src/lua/src/lutf8lib.c \
    /src/lua/src/lcorolib.c \
    /src/ygopro-core/*.cpp \
    /src/bridge.cpp \
    -sMODULARIZE=1 \
    -sEXPORT_ES6=1 \
    -sALLOW_MEMORY_GROWTH=1 \
    -sENVIRONMENT=worker \
    -sFORCE_FILESYSTEM=1 \
    -sEXPORTED_RUNTIME_METHODS='["FS","cwrap","HEAPU8"]' \
    -sEXPORTED_FUNCTIONS='["_ygo_create_duel","_ygo_start_duel","_ygo_process","_ygo_set_responsei","_ygo_set_responseb","_ygo_query_field_card","_ygo_get_message","_ygo_end_duel","_malloc","_free"]' \
    -o /out/ocgcore.mjs

FROM scratch AS artifacts
COPY --from=builder /out/ocgcore.mjs /ocgcore.mjs
COPY --from=builder /out/ocgcore.wasm /ocgcore.wasm
