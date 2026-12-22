import {crc16ccitt} from 'crc';

/**
 * The EMVCo TLV codec: `{id}{2-digit length}{value}` items, and the CRC frame
 * (`6304` + CRC-16/CCITT) that closes a QR string. It knows nothing about
 * which fields VietQR defines — that is the caller's.
 */

const MAX_VALUE_LENGTH = 99;
const CRC_TAG = '6304';
const FRAME_PATTERN = /6304[0-9A-Fa-f]{4}$/;

export interface TlvItem {
  id: string;
  /** The length the item declares; `value` is shorter when the input was truncated. */
  length: number;
  value: string;
}

/** Thrown when an item's two length digits are not a positive number. */
export class TlvLengthError extends Error {
  constructor(public readonly id: string) {
    super(`Length of field ID ${id} is invalid.`);
    this.name = 'TlvLengthError';
  }
}

export type TlvValue = string | number | null | undefined;

/** One item; an absent or empty value encodes to nothing. */
export function encodeItem(id: string, value: TlvValue): string {
  if (value === undefined || value === null || value === '') {
    return '';
  }
  const text = String(value);
  if (text.length > MAX_VALUE_LENGTH) {
    throw new Error(
      `Value of field ID ${id} is ${text.length} characters long; at most ${MAX_VALUE_LENGTH} are allowed.`,
    );
  }
  return `${id}${String(text.length).padStart(2, '0')}${text}`;
}

export function encodeItems(items: ReadonlyArray<readonly [string, TlvValue]>): string {
  return items.map(([id, value]) => encodeItem(id, value)).join('');
}

/** Reads the item at the head of `input`, answering it and what follows. */
export function readItem(input: string): TlvItem & {rest: string} {
  const id = input.substring(0, 2);
  const length = Number(input.substring(2, 4));
  if (Number.isNaN(length) || length <= 0) {
    throw new TlvLengthError(id);
  }
  return {
    id,
    length,
    value: input.substring(4, 4 + length),
    rest: input.substring(4 + length),
  };
}

/**
 * Decodes items one at a time, so a caller validating each as it comes sees
 * errors in input order. A trailing fragment shorter than an id is ignored.
 */
export function* decodeItems(input: string): Generator<TlvItem> {
  let rest = input;
  while (rest.length >= 2) {
    const item = readItem(rest);
    rest = item.rest;
    yield {id: item.id, length: item.length, value: item.value};
  }
}

export function calcCrc(value: string): string {
  return crc16ccitt(value).toString(16).toUpperCase().padStart(4, '0');
}

/** Closes a payload with the CRC item, computed over the payload and its own tag. */
export function frame(payload: string): string {
  const withTag = payload + CRC_TAG;
  return withTag + calcCrc(withTag);
}

/**
 * The payload of a framed string — everything before `6304XXXX` — or
 * `undefined` when the string does not end in the CRC item or the CRC is wrong.
 */
export function unframe(qrString: string): {payload: string; crc: string} | undefined {
  if (!FRAME_PATTERN.test(qrString)) {
    return undefined;
  }
  const crc = qrString.substring(qrString.length - 4);
  const withTag = qrString.substring(0, qrString.length - 4);
  if (parseInt(calcCrc(withTag), 16) !== parseInt(crc, 16)) {
    return undefined;
  }
  return {payload: withTag.substring(0, withTag.length - CRC_TAG.length), crc};
}
