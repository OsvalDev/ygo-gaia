export const MAX_DECK_INPUT_BYTES = 256 * 1024;
export const MAX_CARDS_PER_ZONE = 200;
export const MAX_UINT32_PASSCODE = 0xffff_ffff;

export type CodecErrorCode =
  | 'input-too-large'
  | 'zone-limit-exceeded'
  | 'invalid-syntax'
  | 'invalid-passcode'
  | 'invalid-base64'
  | 'invalid-share-url';

export interface CodecError {
  code: CodecErrorCode;
  messageKey: string;
  line?: number;
}

export interface ImportReport {
  lists: {
    main: number[];
    extra: number[];
    side: number[];
  };
  unknownPasscodes: number[];
}

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

export function isValidPasscode(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= MAX_UINT32_PASSCODE;
}
