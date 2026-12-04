export type CardStat = number | 'unknown' | null;

export type FormatLegality = 'tcg' | 'ocg' | 'tcg-ocg' | 'prerelease';

export type BanlistStatus = 'forbidden' | 'limited' | 'semi-limited' | 'unlimited';

export type FrameType =
  | 'normal'
  | 'effect'
  | 'ritual'
  | 'fusion'
  | 'synchro'
  | 'xyz'
  | 'link'
  | 'spell'
  | 'trap'
  | 'token'
  | 'pendulum-normal'
  | 'pendulum-effect'
  | 'pendulum-ritual'
  | 'pendulum-fusion'
  | 'pendulum-synchro'
  | 'pendulum-xyz';

export type LinkMarker = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export interface CardBanlist {
  tcg: BanlistStatus;
  ocg: BanlistStatus;
}

export interface CardImageKeys {
  small: string | null;
  large: string | null;
  cropped: string | null;
}

export interface CardMonsterStats {
  level: number | null;
  atk: CardStat;
  def: CardStat;
}

export interface Card {
  id: number;
  alias: number | null;
  setcodes?: number[];
  monsterStats?: CardMonsterStats;
  name: string;
  desc: string;
  typeFlags: string[];
  frameType: FrameType;
  isToken: boolean;
  formatLegality: FormatLegality;
  attribute: string | null;
  race: string | null;
  level: number | null;
  rank: number | null;
  linkRating: number | null;
  linkMarkers: LinkMarker[];
  pendulumScale: number | null;
  atk: CardStat;
  def: CardStat;
  archetypes: string[];
  banlist: CardBanlist;
  image: CardImageKeys;
}

const EXTRA_DECK_FRAMES: ReadonlySet<FrameType> = new Set<FrameType>([
  'fusion',
  'synchro',
  'xyz',
  'link',
  'pendulum-fusion',
  'pendulum-synchro',
  'pendulum-xyz',
]);

const PENDULUM_FRAMES: ReadonlySet<FrameType> = new Set<FrameType>([
  'pendulum-normal',
  'pendulum-effect',
  'pendulum-ritual',
  'pendulum-fusion',
  'pendulum-synchro',
  'pendulum-xyz',
]);

export function isUnknownStat(stat: CardStat): stat is 'unknown' {
  return stat === 'unknown';
}

export function formatCardStat(stat: CardStat): string {
  if (stat === 'unknown') {
    return '?';
  }
  if (stat === null) {
    return '—';
  }
  return String(stat);
}

export function isExtraDeckFrame(frame: FrameType): boolean {
  return EXTRA_DECK_FRAMES.has(frame);
}

export function isPendulumFrame(frame: FrameType): boolean {
  return PENDULUM_FRAMES.has(frame);
}
