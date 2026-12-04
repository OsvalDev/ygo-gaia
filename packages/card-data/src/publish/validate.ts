import { brotliCompressSync, gzipSync } from 'node:zlib';

import { err, ok, type Card, type Result } from '@ygo-gaia/deck-core';
import { z } from 'zod';

export const MAX_COMPRESSED_CARDS_BYTES = Math.floor(2.5 * 1024 * 1024);

const CardStatSchema = z.union([z.number().int().nonnegative(), z.literal('unknown'), z.null()]);

const BanlistStatusSchema = z.enum(['forbidden', 'limited', 'semi-limited', 'unlimited']);

export const UpcomingBanlistSchema = z.object({
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
  changesByName: z.record(z.string().min(1), BanlistStatusSchema),
});

export const UpcomingBanlistsSchema = z.object({
  tcg: UpcomingBanlistSchema.optional(),
  ocg: UpcomingBanlistSchema.optional(),
});

const FrameTypeSchema = z.enum([
  'normal',
  'effect',
  'ritual',
  'fusion',
  'synchro',
  'xyz',
  'link',
  'spell',
  'trap',
  'token',
  'pendulum-normal',
  'pendulum-effect',
  'pendulum-ritual',
  'pendulum-fusion',
  'pendulum-synchro',
  'pendulum-xyz',
]);

const LinkMarkerSchema = z.enum(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']);

export const CardSchema = z.object({
  id: z.number().int().positive(),
  alias: z.number().int().positive().nullable(),
  name: z.string().min(1),
  desc: z.string(),
  typeFlags: z.array(z.string().min(1)),
  frameType: FrameTypeSchema,
  isToken: z.boolean(),
  formatLegality: z.enum(['tcg', 'ocg', 'tcg-ocg', 'prerelease']),
  attribute: z.string().nullable(),
  race: z.string().nullable(),
  level: z.number().int().nonnegative().nullable(),
  rank: z.number().int().nonnegative().nullable(),
  linkRating: z.number().int().nonnegative().nullable(),
  linkMarkers: z.array(LinkMarkerSchema),
  pendulumScale: z.number().int().nonnegative().nullable(),
  atk: CardStatSchema,
  def: CardStatSchema,
  monsterStats: z
    .object({
      level: z.number().int().nonnegative().nullable(),
      atk: CardStatSchema,
      def: CardStatSchema,
    })
    .optional(),
  archetypes: z.array(z.string().min(1)),
  banlist: z.object({
    tcg: BanlistStatusSchema,
    ocg: BanlistStatusSchema,
  }),
  image: z.object({
    small: z.string().nullable(),
    large: z.string().nullable(),
    cropped: z.string().nullable(),
  }),
});

export interface ValidationOptions {
  minCardCount: number;
  maxCompressedBytes?: number;
}

export interface ValidationSummary {
  cardCount: number;
  rawBytes: number;
  gzipBytes: number;
  brotliBytes: number;
}

export function validateCards(
  cards: ReadonlyArray<Card>,
  options: ValidationOptions,
): Result<ValidationSummary, string[]> {
  const errors: string[] = [];

  if (cards.length < options.minCardCount) {
    errors.push(
      `Card count ${String(cards.length)} is below minimum threshold ${String(options.minCardCount)}`,
    );
  }

  const seenIds = new Set<number>();
  for (let i = 0; i < cards.length; i += 1) {
    const card = cards[i];
    if (card === undefined) {
      continue;
    }
    const parsed = CardSchema.safeParse(card);
    if (!parsed.success) {
      errors.push(`Card at index ${String(i)} (id=${String(card.id)}) failed schema validation`);
      if (errors.length >= 10) {
        break;
      }
      continue;
    }
    if (seenIds.has(card.id)) {
      errors.push(`Duplicate card id detected: ${String(card.id)}`);
    }
    seenIds.add(card.id);
  }

  if (errors.length > 0) {
    return err(errors);
  }

  const serialized = JSON.stringify(cards);
  const rawBuffer = Buffer.from(serialized, 'utf8');
  const gzipBytes = gzipSync(rawBuffer).byteLength;
  const brotliBytes = brotliCompressSync(rawBuffer).byteLength;
  const maxBytes = options.maxCompressedBytes ?? MAX_COMPRESSED_CARDS_BYTES;

  if (gzipBytes > maxBytes) {
    return err([
      `Compressed cards.json size (${String(gzipBytes)} bytes gzip) exceeds budget (${String(maxBytes)} bytes)`,
    ]);
  }

  return ok({
    cardCount: cards.length,
    rawBytes: rawBuffer.byteLength,
    gzipBytes,
    brotliBytes,
  });
}
