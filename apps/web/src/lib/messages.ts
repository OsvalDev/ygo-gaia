import type { CodecError, ValidationIssue } from '@ygo-gaia/deck-core';

function paramStr(params: Record<string, string | number>, key: string): string {
  const val = params[key];
  return val === undefined ? '' : String(val);
}

export function formatValidationMessage(issue: ValidationIssue): string {
  const p = issue.params;
  switch (issue.messageKey) {
    case 'validation.mainSize':
      return `Main Deck has ${paramStr(p, 'count')} cards (must be ${paramStr(p, 'min')}–${paramStr(p, 'max')}).`;
    case 'validation.extraSize':
      return `Extra Deck has ${paramStr(p, 'count')} cards (max ${paramStr(p, 'max')}).`;
    case 'validation.sideSize':
      return `Side Deck has ${paramStr(p, 'count')} cards (max ${paramStr(p, 'max')}).`;
    case 'validation.copyLimit':
      return `"${paramStr(p, 'cardName')}" has ${paramStr(p, 'count')} copies (max ${paramStr(p, 'max')}).`;
    case 'validation.forbidden':
      return `"${paramStr(p, 'cardName')}" is Forbidden in ${paramStr(p, 'format')}.`;
    case 'validation.limitExceeded':
      return `"${paramStr(p, 'cardName')}" has ${paramStr(p, 'count')} copies (${paramStr(p, 'status')}: max ${paramStr(p, 'allowed')}).`;
    case 'validation.formatIllegal':
      return `"${paramStr(p, 'cardName')}" is not legal in ${paramStr(p, 'format')}.`;
    case 'validation.wrongZone':
      return `"${paramStr(p, 'cardName')}" cannot be placed in the ${paramStr(p, 'zone')} zone.`;
    case 'validation.unplayableCard':
      return `"${paramStr(p, 'cardName')}" is a Token/unplayable card and cannot be in a deck.`;
    case 'validation.unknownCard':
      return `Unknown card passcode ${paramStr(p, 'cardId')} (not in local catalog).`;
    case 'validation.banlistUpcomingChange':
      return `"${paramStr(p, 'cardName')}" changes from ${paramStr(p, 'currentStatus')} to ${paramStr(p, 'upcomingStatus')} on ${paramStr(p, 'effectiveDate')}.`;
    default:
      return issue.code;
  }
}

export function formatCodecError(error: CodecError): string {
  const lineSuffix = error.line !== undefined ? ` (line ${String(error.line)})` : '';
  switch (error.code) {
    case 'input-too-large':
      return 'Input exceeds the 256 KB maximum size limit.';
    case 'zone-limit-exceeded':
      return `Zone exceeds the 200-card import limit${lineSuffix}.`;
    case 'invalid-passcode':
      return `Invalid card passcode${lineSuffix}.`;
    case 'invalid-base64':
      return 'Invalid base64 payload in ydke:// link.';
    case 'invalid-share-url':
      return 'Invalid or corrupted deck share link.';
    case 'invalid-syntax':
    default:
      return `Unrecognized or malformed deck format${lineSuffix}.`;
  }
}
