import {IDecryptedQrDataOptions, IVietQrDataV1} from '../interfaces';
import {
  decodeItems,
  encodeItem,
  encodeItems,
  frame,
  readItem,
  TlvLengthError,
  unframe,
} from '../tlv/tlv';
import {FieldSpec, SectionSpec, VERSION_FIELD, VIETQR_V1} from './vietqr-v1.fields';

type Values = Record<string, unknown>;
type Item = {value: string; length: number};

/** One rule, one message, in both directions. */
function checkItem(field: FieldSpec, value: string, declaredLength: number): void {
  const {name, maxLength, fixedLength, validate} = field;
  if (!value && !field.mayBeEmpty) {
    throw new Error(`Field ${name} in QR string is required.`);
  }
  if (value && value.length !== declaredLength) {
    throw new Error(`Length of ${name} is not equal to defined length in QR string.`);
  }
  if (maxLength && maxLength < declaredLength) {
    throw new Error(`Length of ${name} in QR string must be less than or equal to ${maxLength}.`);
  }
  if (fixedLength && fixedLength !== declaredLength) {
    throw new Error(`Length of ${name} in QR string must be equal to ${fixedLength}.`);
  }
  if (validate && !validate(value)) {
    throw new Error(`Value of ${name} is invalid`);
  }
}

/** A section's presence rules, over the values its items carry. */
function checkPresence(section: SectionSpec, valueOf: (id: string) => string | undefined): void {
  for (const field of section.fields) {
    if (field.required && !valueOf(field.id)) {
      throw new Error(section.missing(field.name));
    }
  }
  for (const field of section.fields) {
    const when = field.requiredWhen;
    if (when && valueOf(when.id) === when.equals && !valueOf(field.id)) {
      throw new Error((section.missingWhen ?? section.missing)(field.name));
    }
  }
}

function encodeSection(values: Values | null | undefined, section: SectionSpec): string {
  const encoded: Record<string, string> = {};
  for (const field of section.fields) {
    const raw = values?.[field.key];
    const value = field.section
      ? raw
        ? encodeSection(raw as Values, field.section)
        : ''
      : raw === undefined || raw === null
        ? ''
        : String(raw);
    if (value) checkItem(field, value, value.length);
    encoded[field.id] = value;
  }
  checkPresence(section, (id) => encoded[id]);
  return encodeItems(section.fields.map((field) => [field.id, encoded[field.id]]));
}

/**
 * The QR string for `data`, CRC included. Throws, with the message decoding
 * would give, on any value the decoder would refuse.
 */
export function encodeVietQr(data: IVietQrDataV1): string {
  const version = data.version ? String(data.version) : '';
  checkItem(VERSION_FIELD, version, version.length);
  return frame(
    encodeItem(VERSION_FIELD.id, version) + encodeSection(data as unknown as Values, VIETQR_V1),
  );
}

function lengthError(section: SectionSpec, id: string): Error {
  const field = section.fields.find((f) => f.id === id);
  if (field) return new Error(`Length of ${field.name} in QR string is invalid.`);
  return new Error(
    `Length of unknown field ID ${id}${
      section.context ? ' in ' + section.context + ' field' : ''
    } of QR is invalid.`,
  );
}

/** Validates each known item as it is read, so the first error in the input is the one thrown. */
function readSection(raw: string, section: SectionSpec): Record<string, Item> {
  const items: Record<string, Item> = {};
  try {
    for (const {id, value, length} of decodeItems(raw)) {
      const field = section.fields.find((f) => f.id === id);
      if (!field) continue;
      checkItem(field, value, length);
      items[id] = {value, length};
    }
  } catch (err) {
    if (err instanceof TlvLengthError) throw lengthError(section, err.id);
    throw err;
  }
  return items;
}

function decodeSection(raw: string, section: SectionSpec, lean: boolean): Values {
  const items = readSection(raw, section);
  checkPresence(section, (id) => items[id]?.value);
  const result: Values = {};
  for (const field of section.fields) {
    const value = items[field.id]?.value;
    const decoded = field.section
      ? value
        ? decodeSection(value, field.section, lean)
        : undefined
      : value !== undefined && field.parse
        ? field.parse(value)
        : value;
    if (!lean || field.required || field.keepWhenEmpty || decoded) {
      result[field.key] = decoded;
    }
  }
  return result;
}

function decodeVersion(payload: string): string {
  const {id, name} = VERSION_FIELD;
  if (!payload.startsWith(id)) {
    throw new Error(`Field ${name} in QR string must be start with ${id}.`);
  }
  let item;
  try {
    item = readItem(payload.substring(0, 6));
  } catch (err) {
    if (err instanceof TlvLengthError)
      throw new Error(`Length of ${name} in QR string is invalid.`);
    throw err;
  }
  checkItem(VERSION_FIELD, item.value, item.length);
  return item.value;
}

/** The data a QR string carries; throws on a bad CRC or on any field its rules refuse. */
export function decodeVietQr(qrString: string, options?: IDecryptedQrDataOptions): IVietQrDataV1 {
  const framed = unframe(qrString);
  if (!framed) {
    throw new Error('QR string has invalid Cyclic Redundency checksum.');
  }
  const {lean = true} = options || {};
  const version = decodeVersion(framed.payload);
  const fields = decodeSection(framed.payload.substring(6), VIETQR_V1, lean);
  return {version, ...fields, crcCode: framed.crc} as unknown as IVietQrDataV1;
}
