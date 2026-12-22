import {ServiceCode} from '../constants';
import {
  createQRCode,
  getEnumKeys,
  getEnumValues,
  isAN,
  isANS,
  isFloatingPointAmount,
  isNumeric,
  isServiceCode,
  isTipOrConvenienceIndicator,
  isValidCountryCode,
  isValidCurrencyCode,
} from './index';

describe('getEnumKeys', () => {
  it('getEnumKeys done', () => {
    const obj = {
      a: 1,
      b: 2,
    };
    const res = getEnumKeys(obj);
    expect(res).toStrictEqual(['a', 'b']);
  });

  it('should filter out reverse numeric-enum mapping keys', () => {
    // TypeScript numeric enums produce {A:0, B:1, '0':'A', '1':'B'}
    const numericEnum = {A: 0, B: 1, C: 2, '0': 'A', '1': 'B', '2': 'C'};
    expect(getEnumKeys(numericEnum)).toStrictEqual(['A', 'B', 'C']);
  });
});

describe('getEnumValues', () => {
  it('getEnumValues done', () => {
    const obj = {a: 1, b: 2};
    const rs = getEnumValues(obj);
    expect(rs).toStrictEqual([1, 2]);
  });
});

describe('isValidCountryCode', () => {
  it('case valid country code should return true', () => {
    expect(isValidCountryCode('VN')).toBeTruthy();
    expect(isValidCountryCode('MY')).toBeTruthy();
  });
  it('invalid country code should return false', () => {
    expect(isValidCountryCode('a')).toBeFalsy();
    expect(isValidCountryCode('vn')).toBeFalsy();
  });
  it('valid format but not in ISO 3166-1 alpha-2 should return false', () => {
    expect(isValidCountryCode('AA')).toBeFalsy();
    expect(isValidCountryCode('ZZ')).toBeFalsy();
  });
});

describe('isValidCurrencyCode', () => {
  it('should return true', () => {
    expect(isValidCurrencyCode('704')).toBeTruthy(); // VND
    expect(isValidCurrencyCode(458)).toBeTruthy(); // MYR
    expect(isValidCurrencyCode(840)).toBeTruthy(); // USD
  });
  it('should return false', () => {
    expect(isValidCurrencyCode(1)).toBeFalsy(); // below valid ISO 4217 range
    expect(isValidCurrencyCode(2)).toBeFalsy(); // below valid ISO 4217 range
    expect(isValidCurrencyCode('abc')).toBeFalsy(); // non-numeric
  });
});

describe('isServiceCode', () => {
  it('should return true', () => {
    expect(isServiceCode(ServiceCode.BY_ACCOUNT_NUMBER)).toBeTruthy();
    expect(isServiceCode(ServiceCode.BY_CARD_NUMBER)).toBeTruthy();
    expect(isServiceCode(ServiceCode.BY_CASH_WITHDRAWL_SERVICE)).toBeTruthy();
    expect(isServiceCode(ServiceCode.BY_PRODUCT_PAYMENT_SERVICE)).toBeTruthy();
  });
  it('should return false', () => {
    expect(isServiceCode('FTT')).toBeFalsy();
    expect(isServiceCode('FTTA')).toBeFalsy();
  });
});

describe('isNumeric', () => {
  it('should be return true', () => {
    expect(isNumeric('122')).toBeTruthy();
  });

  it('should be return false', () => {
    expect(isNumeric('abc')).toBeFalsy();
    expect(isNumeric('12abc')).toBeFalsy();
  });
});

describe('isFloatingPointAmount', () => {
  it('should be return true', () => {
    expect(isFloatingPointAmount('12')).toBeTruthy();
    expect(isFloatingPointAmount('12.0')).toBeTruthy();
    expect(isFloatingPointAmount('12.05')).toBeTruthy();
    expect(isFloatingPointAmount('312.00')).toBeTruthy();
  });
  it('should be return false', () => {
    expect(isFloatingPointAmount('abc.de')).toBeFalsy();
    expect(isFloatingPointAmount('a2.')).toBeFalsy();
    expect(isFloatingPointAmount('a2.05')).toBeFalsy();
    expect(isFloatingPointAmount('12.0b')).toBeFalsy();
  });
});

describe('isANS', () => {
  it('valid', () => {
    expect(
      isANS('ABCDEFGHIKLMNOPQRSTUVWXYZabcdefghiklmnopqrstuvwxyz1234567890 ,.;:!@#&*^$&*()[]{}=+_-'),
    ).toBeTruthy();
  });

  it('is not valid', () => {
    expect(isANS('Ж')).toBeFalsy();
  });
});

describe('isAN', () => {
  it('valid', () => {
    expect(isAN('10Z')).toBeTruthy();
    expect(isAN('ABCDEFGHIKLMNOPQRSTUVWXYZabcdefghiklmnopqrstuvwxyz1234567890')).toBeTruthy();
  });

  it('is not valid', () => {
    expect(isAN('10.5.5')).toBeFalsy();
    expect(isAN('.@=+')).toBeFalsy();
    expect(
      isAN('ABCDEFGHIKLMNOPQRSTUVWXYZabcdefghiklmnopqrstuvwxyz1234567890 ,.;:!@#&*^$&*()[]{}=+_-'),
    ).toBeFalsy();
  });
});
describe('isTipOrConvenienceIndicator', () => {
  it('should return true for valid indicators', () => {
    expect(isTipOrConvenienceIndicator('01')).toBeTruthy(); // INPUT_TIP
    expect(isTipOrConvenienceIndicator('02')).toBeTruthy(); // FEE_FIXED
    expect(isTipOrConvenienceIndicator('03')).toBeTruthy(); // FEE_PERCENTAGE
  });
  it('should return false for invalid indicators', () => {
    expect(isTipOrConvenienceIndicator('00')).toBeFalsy();
    expect(isTipOrConvenienceIndicator('04')).toBeFalsy();
    expect(isTipOrConvenienceIndicator('')).toBeFalsy();
  });
});

describe('createQRCode', () => {
  const pngSize = (dataUrl: string) => {
    const png = Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64');
    return {width: png.readUInt32BE(16), height: png.readUInt32BE(20)};
  };

  it('draws the image at the width asked for', async () => {
    expect(pngSize(await createQRCode('hello', {width: 500}))).toEqual({width: 500, height: 500});
  });

  it('draws a 200px image by default', async () => {
    expect(pngSize(await createQRCode('hello'))).toEqual({width: 200, height: 200});
  });

  it('rejects a string too long for a QR code, rather than leaving the rejection unhandled', async () => {
    await expect(createQRCode('x'.repeat(5000))).rejects.toThrow(
      'The amount of data is too big to be stored in a QR Code',
    );
  });
});
