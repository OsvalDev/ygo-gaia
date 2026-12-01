import type { DeckLists, DeckZone } from '../deck.js';
import { err, ok, type Result } from '../result.js';

import {
  isValidPasscode,
  MAX_CARDS_PER_ZONE,
  MAX_DECK_INPUT_BYTES,
  utf8ByteLength,
  type CodecError,
} from './common.js';

export function parseYdk(raw: string): Result<DeckLists, CodecError> {
  if (utf8ByteLength(raw) > MAX_DECK_INPUT_BYTES) {
    return err({ code: 'input-too-large', messageKey: 'codec.inputTooLarge' });
  }

  const normalized = raw.startsWith('\uFEFF') ? raw.slice(1) : raw;
  const lines = normalized.split(/\r?\n/u);

  const lists: DeckLists = { main: [], extra: [], side: [] };
  let activeZone: DeckZone | null = null;
  let hasSectionHeader = false;

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    if (rawLine === undefined) {
      continue;
    }
    const line = rawLine.trim();
    if (line.length === 0) {
      continue;
    }

    if (line === '#main') {
      activeZone = 'main';
      hasSectionHeader = true;
      continue;
    }
    if (line === '#extra') {
      activeZone = 'extra';
      hasSectionHeader = true;
      continue;
    }
    if (line === '!side') {
      activeZone = 'side';
      hasSectionHeader = true;
      continue;
    }

    if (line.startsWith('#')) {
      continue;
    }

    if (activeZone === null) {
      return err({
        code: 'invalid-syntax',
        messageKey: 'codec.missingSection',
        line: i + 1,
      });
    }

    if (!/^\d+$/u.test(line)) {
      return err({
        code: 'invalid-passcode',
        messageKey: 'codec.invalidPasscode',
        line: i + 1,
      });
    }

    const passcode = Number(line);
    if (!isValidPasscode(passcode)) {
      return err({
        code: 'invalid-passcode',
        messageKey: 'codec.invalidPasscode',
        line: i + 1,
      });
    }

    if (lists[activeZone].length >= MAX_CARDS_PER_ZONE) {
      return err({
        code: 'zone-limit-exceeded',
        messageKey: 'codec.zoneLimitExceeded',
        line: i + 1,
      });
    }

    lists[activeZone].push(passcode);
  }

  if (!hasSectionHeader) {
    return err({
      code: 'invalid-syntax',
      messageKey: 'codec.missingSection',
    });
  }

  return ok(lists);
}

export function serializeYdk(deck: DeckLists): string {
  const lines: string[] = ['#created by YGO Gaia', '#main'];
  for (const id of deck.main) {
    lines.push(String(id));
  }
  lines.push('#extra');
  for (const id of deck.extra) {
    lines.push(String(id));
  }
  lines.push('!side');
  for (const id of deck.side) {
    lines.push(String(id));
  }
  return `${lines.join('\n')}\n`;
}
