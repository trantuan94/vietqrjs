import {
  calcCrc,
  decodeItems,
  encodeItem,
  encodeItems,
  frame,
  readItem,
  TlvLengthError,
  unframe,
} from './tlv';

const CASH_QR =
  '00020101021238500010A000000727012200069704030108123456780206QRCASH5204601153037045802VN5915NGUYEN HUU HUAN6005HANOI6237052120190109155714228384707080000111163041009';
const ACCOUNT_QR =
  '00020101021138570010A00000072701270006970403011200110123456780208QRIBFTTA53037045802VN6304F4E5';
const DESCRIPTION_QR =
  '00020101021238600010A00000072701300006970403011697040311012345670208QRIBFTTC530370454061800005802VN62340107NPS68690819thanh toan don hang6304A203';

describe('encodeItem', () => {
  it('writes id, two-digit length and value', () => {
    expect(encodeItem('59', 'abc')).toEqual('5903abc');
    expect(encodeItem('53', 704)).toEqual('5303704');
  });

  it('encodes an absent or empty value as nothing', () => {
    expect(encodeItem('59', undefined)).toEqual('');
    expect(encodeItem('59', null)).toEqual('');
    expect(encodeItem('59', '')).toEqual('');
  });

  it('accepts 99 characters and refuses 100, which the length cannot express', () => {
    expect(encodeItem('62', 'x'.repeat(99))).toEqual('6299' + 'x'.repeat(99));
    expect(() => encodeItem('62', 'x'.repeat(100))).toThrow(
      'Value of field ID 62 is 100 characters long; at most 99 are allowed.',
    );
  });
});

describe('encodeItems', () => {
  it('concatenates items in order, skipping empty ones', () => {
    expect(
      encodeItems([
        ['00', '01'],
        ['01', undefined],
        ['58', 'VN'],
      ]),
    ).toEqual('0002015802VN');
  });
});

describe('readItem', () => {
  it('answers the head item and the rest', () => {
    expect(readItem('0002015802VN')).toEqual({id: '00', length: 2, value: '01', rest: '5802VN'});
  });

  it('answers a truncated value with its declared length', () => {
    expect(readItem('5910ABC')).toEqual({id: '59', length: 10, value: 'ABC', rest: ''});
  });

  it.each(['59AB', '5900', '59'])('refuses an invalid length in %p', (input) => {
    expect(() => readItem(input)).toThrow(TlvLengthError);
    expect(() => readItem(input)).toThrow('Length of field ID 59 is invalid.');
  });
});

describe('decodeItems', () => {
  it('yields every item, known or not', () => {
    expect([...decodeItems('0002019903abc5802VN')]).toEqual([
      {id: '00', length: 2, value: '01'},
      {id: '99', length: 3, value: 'abc'},
      {id: '58', length: 2, value: 'VN'},
    ]);
  });

  it('ignores a trailing fragment shorter than an id', () => {
    expect([...decodeItems('0002015')]).toEqual([{id: '00', length: 2, value: '01'}]);
  });

  it('yields the items before an invalid one, then throws', () => {
    const items = decodeItems('000201XX..');
    expect(items.next().value).toEqual({id: '00', length: 2, value: '01'});
    expect(() => items.next()).toThrow(TlvLengthError);
  });

  it('decodes what encodeItems wrote', () => {
    const input: Array<[string, string]> = [
      ['00', '01'],
      ['38', '0010A000000727'],
      ['59', 'x'.repeat(99)],
    ];
    expect([...decodeItems(encodeItems(input))].map(({id, value}) => [id, value])).toEqual(input);
  });
});

describe('calcCrc', () => {
  it('computes CRC-16/CCITT as four uppercase hex digits', () => {
    expect(calcCrc(CASH_QR.slice(0, -4))).toEqual('1009');
    expect(calcCrc(ACCOUNT_QR.slice(0, -4))).toEqual('F4E5');
    expect(calcCrc(DESCRIPTION_QR.slice(0, -4))).toEqual('A203');
  });

  it('pads a CRC below 0x1000 to four digits', () => {
    const short = Array.from({length: 5000}, (_, i) => `x${i}`).find(
      (s) => parseInt(calcCrc(s), 16) < 0x1000,
    ) as string;
    expect(calcCrc(short)).toMatch(/^0[0-9A-F]{3}$/);
  });
});

describe('frame / unframe', () => {
  it('closes a payload with 6304 and its CRC', () => {
    expect(frame(ACCOUNT_QR.slice(0, -8))).toEqual(ACCOUNT_QR);
  });

  it.each([CASH_QR, ACCOUNT_QR, DESCRIPTION_QR])('unframes a valid string', (qr) => {
    expect(unframe(qr)).toEqual({payload: qr.slice(0, -8), crc: qr.slice(-4)});
  });

  it('accepts a lowercase CRC', () => {
    expect(unframe(ACCOUNT_QR.slice(0, -4) + 'f4e5')).toBeDefined();
  });

  it('refuses a wrong CRC', () => {
    expect(unframe(CASH_QR.slice(0, -4) + '100A')).toBeUndefined();
    expect(unframe(DESCRIPTION_QR.slice(0, -4) + 'A201')).toBeUndefined();
  });

  it('refuses a string whose CRC matches but which does not end in the CRC item', () => {
    const payload = '0002010102115802VN';
    expect(unframe(payload + calcCrc(payload))).toBeUndefined();
  });

  it('answers the same on repeated calls (regression: stateful regex)', () => {
    expect(unframe(ACCOUNT_QR)).toBeDefined();
    expect(unframe(ACCOUNT_QR)).toBeDefined();
    expect(unframe(ACCOUNT_QR)).toBeDefined();
  });
});
