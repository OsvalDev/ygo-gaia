/**
 * Thin C/WASM bridge over Project Ignis / edo9300 ygopro-core (AGPL-3.0).
 * Reads card data and Lua scripts from Emscripten's virtual filesystem (/scripts, /cards.json).
 */
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>
#include <unordered_map>
#include <vector>

#include "ocgapi.h"
#include "card.h"

namespace {

std::unordered_map<uint32_t, card_data> g_cards;
std::vector<uint8_t> g_script_buffer;
std::vector<uint8_t> g_message_buffer(65536);

uint32_t read_card_callback(uint32_t code, card_data* data) {
  auto it = g_cards.find(code);
  if (it == g_cards.end()) {
    std::memset(data, 0, sizeof(card_data));
    return 0;
  }
  *data = it->second;
  return 1;
}

byte* read_script_callback(const char* script_name, int* len) {
  if (!script_name || !len) {
    return nullptr;
  }
  std::string path = script_name;
  if (path.rfind("./", 0) == 0) {
    path = "/" + path.substr(2);
  } else if (path[0] != '/') {
    path = "/scripts/" + path;
  }

  FILE* f = std::fopen(path.c_str(), "rb");
  if (!f) {
    *len = 0;
    return nullptr;
  }
  std::fseek(f, 0, SEEK_END);
  long size = std::ftell(f);
  std::fseek(f, 0, SEEK_SET);
  if (size <= 0) {
    std::fclose(f);
    *len = 0;
    return nullptr;
  }
  g_script_buffer.resize(static_cast<size_t>(size));
  size_t read_bytes = std::fread(g_script_buffer.data(), 1, static_cast<size_t>(size), f);
  std::fclose(f);
  *len = static_cast<int>(read_bytes);
  return g_script_buffer.data();
}

uint32_t handle_message_callback(void* /*pduel*/, uint32_t message_type) {
  (void)message_type;
  return 0;
}

}  // namespace

extern "C" {

void ygo_register_card(
    uint32_t code,
    uint32_t alias,
    uint64_t setcode,
    uint32_t type,
    uint32_t level,
    uint32_t attribute,
    uint32_t race,
    int32_t attack,
    int32_t defense,
    uint32_t lscale,
    uint32_t rscale,
    uint32_t link_marker) {
  card_data data{};
  data.code = code;
  data.alias = alias;
  data.setcode[0] = static_cast<uint16_t>(setcode & 0xffff);
  data.setcode[1] = static_cast<uint16_t>((setcode >> 16) & 0xffff);
  data.setcode[2] = static_cast<uint16_t>((setcode >> 32) & 0xffff);
  data.setcode[3] = static_cast<uint16_t>((setcode >> 48) & 0xffff);
  data.type = type;
  data.level = level;
  data.attribute = attribute;
  data.race = race;
  data.attack = attack;
  data.defense = defense;
  data.lscale = lscale;
  data.rscale = rscale;
  data.link_marker = link_marker;
  g_cards[code] = data;
}

uintptr_t ygo_create_duel(uint32_t seed) {
  set_script_reader(read_script_callback);
  set_card_reader(read_card_callback);
  set_message_handler(handle_message_callback);
  return create_duel(seed);
}

void ygo_start_duel(uintptr_t pduel, uint32_t options) {
  start_duel(pduel, options);
}

uint32_t ygo_process(uintptr_t pduel) {
  return process(pduel);
}

void ygo_set_responsei(uintptr_t pduel, int32_t value) {
  set_responsei(pduel, value);
}

void ygo_set_responseb(uintptr_t pduel, const uint8_t* buf) {
  set_responseb(pduel, const_cast<byte*>(buf));
}

int32_t ygo_query_field_card(
    uintptr_t pduel,
    uint8_t playerid,
    uint8_t location,
    uint32_t query_flag,
    uint8_t* buf,
    int32_t use_cache) {
  return query_field_card(pduel, playerid, location, query_flag, buf, use_cache);
}

int32_t ygo_get_message(uintptr_t pduel, uint8_t** out_ptr) {
  int32_t len = get_message(pduel, g_message_buffer.data());
  if (out_ptr) {
    *out_ptr = g_message_buffer.data();
  }
  return len;
}

void ygo_end_duel(uintptr_t pduel) {
  end_duel(pduel);
}

}  // extern "C"
