/**
 * Thin C/WASM bridge over edo9300/ygopro-core v11 OCG_* C API (AGPL-3.0).
 * Reads card data from registered records and Lua scripts from Emscripten's virtual FS (/scripts).
 */
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>
#include <unordered_map>
#include <vector>

#include "ocgapi.h"

namespace {

struct StoredCard {
  OCG_CardData data;
  std::vector<uint16_t> setcodes;
};

std::unordered_map<uint32_t, StoredCard> g_cards;
std::vector<uint8_t> g_script_buffer;

void read_card_callback(void* /*payload*/, uint32_t code, OCG_CardData* data) {
  if (!data) {
    return;
  }
  auto it = g_cards.find(code);
  if (it == g_cards.end()) {
    std::memset(data, 0, sizeof(OCG_CardData));
    return;
  }
  *data = it->second.data;
  data->setcodes = it->second.setcodes.data();
}

void read_card_done_callback(void* /*payload*/, OCG_CardData* /*data*/) {}

FILE* open_script_file(const std::string& script_name) {
  std::vector<std::string> candidates;
  if (script_name.rfind("./", 0) == 0) {
    candidates.push_back("/" + script_name.substr(2));
  } else if (!script_name.empty() && script_name[0] == '/') {
    candidates.push_back(script_name);
  } else {
    candidates.push_back("/scripts/" + script_name);
    candidates.push_back("/scripts/official/" + script_name);
  }
  for (const auto& candidate : candidates) {
    FILE* f = std::fopen(candidate.c_str(), "rb");
    if (f) {
      return f;
    }
  }
  return nullptr;
}

int read_script_callback(void* /*payload*/, OCG_Duel duel, const char* script_name) {
  if (!script_name || !duel) {
    return 0;
  }
  FILE* f = open_script_file(script_name);
  if (!f) {
    return 0;
  }
  std::fseek(f, 0, SEEK_END);
  long size = std::ftell(f);
  std::fseek(f, 0, SEEK_SET);
  if (size <= 0) {
    std::fclose(f);
    return 0;
  }
  g_script_buffer.resize(static_cast<size_t>(size));
  size_t read_bytes = std::fread(g_script_buffer.data(), 1, static_cast<size_t>(size), f);
  std::fclose(f);

  return OCG_LoadScript(
      duel,
      reinterpret_cast<const char*>(g_script_buffer.data()),
      static_cast<uint32_t>(read_bytes),
      script_name);
}

void log_handler_callback(void* /*payload*/, const char* /*message*/, int /*type*/) {}

}  // namespace

extern "C" {

void ygo_register_card(
    uint32_t code,
    uint32_t alias,
    uint32_t setcode_lo,
    uint32_t setcode_hi,
    uint32_t type,
    uint32_t level,
    uint32_t attribute,
    uint32_t race_lo,
    uint32_t race_hi,
    int32_t attack,
    int32_t defense,
    uint32_t lscale,
    uint32_t rscale,
    uint32_t link_marker) {
  uint64_t setcode = static_cast<uint64_t>(setcode_lo) | (static_cast<uint64_t>(setcode_hi) << 32);
  uint64_t race = static_cast<uint64_t>(race_lo) | (static_cast<uint64_t>(race_hi) << 32);
  StoredCard entry{};
  entry.data.code = code;
  entry.data.alias = alias;
  entry.setcodes.clear();
  for (int i = 0; i < 4; ++i) {
    uint16_t sc = static_cast<uint16_t>((setcode >> (i * 16)) & 0xffff);
    if (sc != 0) {
      entry.setcodes.push_back(sc);
    }
  }
  entry.setcodes.push_back(0);
  entry.data.setcodes = entry.setcodes.data();
  entry.data.type = type;
  entry.data.level = level;
  entry.data.attribute = attribute;
  entry.data.race = race;
  entry.data.attack = attack;
  entry.data.defense = defense;
  entry.data.lscale = lscale;
  entry.data.rscale = rscale;
  entry.data.link_marker = link_marker;
  g_cards[code] = std::move(entry);
}

uintptr_t ygo_create_duel(uint32_t seed, uint32_t flags) {
  OCG_DuelOptions options{};
  uint64_t base_seed = seed == 0 ? 1ULL : static_cast<uint64_t>(seed);
  options.seed[0] = base_seed;
  options.seed[1] = base_seed ^ 0x9e3779b97f4a7c15ULL;
  options.seed[2] = base_seed ^ 0xbf58476d1ce4e5b9ULL;
  options.seed[3] = base_seed ^ 0x94d049bb133111ebULL;
  options.flags = flags;
  options.team1 = {8000, 5, 1};
  options.team2 = {8000, 5, 1};
  options.cardReader = read_card_callback;
  options.payload1 = nullptr;
  options.scriptReader = read_script_callback;
  options.payload2 = nullptr;
  options.logHandler = log_handler_callback;
  options.payload3 = nullptr;
  options.cardReaderDone = read_card_done_callback;
  options.payload4 = nullptr;
  options.enableUnsafeLibraries = 0;

  OCG_Duel duel = nullptr;
  int status = OCG_CreateDuel(&duel, &options);
  if (status != OCG_DUEL_CREATION_SUCCESS) {
    return 0;
  }
  read_script_callback(nullptr, duel, "constant.lua");
  read_script_callback(nullptr, duel, "utility.lua");
  return reinterpret_cast<uintptr_t>(duel);
}

void ygo_new_card(
    uintptr_t pduel,
    uint8_t team,
    uint8_t duelist,
    uint32_t code,
    uint8_t con,
    uint32_t loc,
    uint32_t seq,
    uint32_t pos) {
  if (pduel == 0) {
    return;
  }
  OCG_NewCardInfo info{};
  info.team = team;
  info.duelist = duelist;
  info.code = code;
  info.con = con;
  info.loc = loc;
  info.seq = seq;
  info.pos = pos;
  OCG_DuelNewCard(reinterpret_cast<OCG_Duel>(pduel), &info);
}

void ygo_start_duel(uintptr_t pduel, uint32_t /*options*/) {
  if (pduel == 0) {
    return;
  }
  OCG_StartDuel(reinterpret_cast<OCG_Duel>(pduel));
}

int32_t ygo_process(uintptr_t pduel) {
  if (pduel == 0) {
    return OCG_DUEL_STATUS_END;
  }
  return OCG_DuelProcess(reinterpret_cast<OCG_Duel>(pduel));
}

void ygo_set_responsei(uintptr_t pduel, int32_t value) {
  if (pduel == 0) {
    return;
  }
  OCG_DuelSetResponse(reinterpret_cast<OCG_Duel>(pduel), &value, sizeof(int32_t));
}

void ygo_set_responseb(uintptr_t pduel, const uint8_t* buf, uint32_t len) {
  if (pduel == 0 || !buf) {
    return;
  }
  OCG_DuelSetResponse(reinterpret_cast<OCG_Duel>(pduel), buf, len);
}

int32_t ygo_query_field_card(
    uintptr_t pduel,
    uint8_t playerid,
    uint8_t location,
    uint32_t query_flag,
    uint8_t* buf,
    int32_t /*use_cache*/) {
  if (pduel == 0 || !buf) {
    return 0;
  }
  OCG_QueryInfo info{};
  info.flags = query_flag;
  info.con = playerid;
  info.loc = location;
  info.seq = 0;
  info.overlay_seq = 0;

  uint32_t len = 0;
  void* res = OCG_DuelQueryLocation(reinterpret_cast<OCG_Duel>(pduel), &len, &info);
  if (!res || len == 0) {
    return 0;
  }
  std::memcpy(buf, res, len);
  return static_cast<int32_t>(len);
}

int32_t ygo_get_message(uintptr_t pduel, uint8_t** out_ptr) {
  if (pduel == 0) {
    return 0;
  }
  uint32_t len = 0;
  void* msg = OCG_DuelGetMessage(reinterpret_cast<OCG_Duel>(pduel), &len);
  if (out_ptr) {
    *out_ptr = static_cast<uint8_t*>(msg);
  }
  return static_cast<int32_t>(len);
}

void ygo_end_duel(uintptr_t pduel) {
  if (pduel == 0) {
    return;
  }
  OCG_DestroyDuel(reinterpret_cast<OCG_Duel>(pduel));
}

}  // extern "C"
