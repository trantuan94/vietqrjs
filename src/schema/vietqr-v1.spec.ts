import {
  BankBIN,
  MerchantCategoryCode,
  ServiceCode,
  TipOrConvenienceIndicatorType,
} from '../constants';
import {VietQRV1Builder} from '../builder';
import {VietQrV1Decryptor} from '../decryptor';
import {encodeItems, frame} from '../tlv/tlv';

const decryptor = new VietQrV1Decryptor();
const account = () =>
  new VietQRV1Builder().setMerchantAccountInfo({
    beneficiaryOrg: {acquierId: BankBIN.VIETCOMBANK, merchantId: '0123456789'},
  });
const roundTrip = (builder: VietQRV1Builder) => decryptor.decrypt(builder.build().getQrString());

describe('VietQR v1 round trip: what the builder writes, the decryptor reads back', () => {
  it('a static account transfer', () => {
    // Strict: merchantCategoryCode stays in a lean result even when absent.
    expect(roundTrip(account())).toStrictEqual({
      version: '01',
      initMethod: '11',
      merchantAccInfo: {
        guid: 'A000000727',
        beneficiaryOrg: {acquierId: BankBIN.VIETCOMBANK, merchantId: '0123456789'},
        serviceCode: ServiceCode.BY_ACCOUNT_NUMBER,
      },
      merchantCategoryCode: undefined,
      txnCurrency: 704,
      countryCode: 'VN',
      crcCode: expect.stringMatching(/^[0-9A-F]{4}$/),
    });
  });

  it('every field and section', () => {
    const builder = new VietQRV1Builder()
      .setMerchantAccountInfo({
        beneficiaryOrg: {acquierId: BankBIN.ACB, merchantId: '1234567890123456789'},
        serviceCode: ServiceCode.BY_PRODUCT_PAYMENT_SERVICE,
      })
      .setMerchantCategoryCode(MerchantCategoryCode.EATING_PLACES_AND_RESTAURANTS)
      .setTxnAmount(120000.5)
      .setTipOrConvenienceIndicator(TipOrConvenienceIndicatorType.FEE_FIXED, '5000')
      .setTxnCurrency(704)
      .setTxnCountry('VN')
      .setMerchantName('C'.repeat(30))
      .setMerchantCity('HA NOI CITY 123')
      .setPostalCode('100000')
      .setAdditionalData({
        billNumber: 'B1',
        mobileNumber: '0390000001',
        storeLabel: 'S1',
        loyaltyNumber: 'L1',
        referenceLabel: 'R1',
        customerLabel: 'C1',
        terminalLabel: 'T1',
        purposeOfTxn: 'p'.repeat(25),
        additionalConsumerDataReq: 'A',
      })
      .setLanguageTemplate({preference: 'en', merchantName: 'Shop VN', merchantCity: 'Hanoi'});

    expect(roundTrip(builder)).toEqual({
      version: '01',
      initMethod: '12',
      merchantAccInfo: {
        guid: 'A000000727',
        beneficiaryOrg: {acquierId: BankBIN.ACB, merchantId: '1234567890123456789'},
        serviceCode: ServiceCode.BY_PRODUCT_PAYMENT_SERVICE,
      },
      merchantCategoryCode: MerchantCategoryCode.EATING_PLACES_AND_RESTAURANTS,
      txnCurrency: 704,
      txnAmount: '120000.5',
      tipConvenienceIndicator: TipOrConvenienceIndicatorType.FEE_FIXED,
      convenienceFeeFixed: '5000',
      countryCode: 'VN',
      merchantName: 'C'.repeat(30),
      merchantCity: 'HA NOI CITY 123',
      postalCode: '100000',
      additionalData: {
        billNumber: 'B1',
        mobileNumber: '0390000001',
        storeLabel: 'S1',
        loyaltyNumber: 'L1',
        referenceLabel: 'R1',
        customerLabel: 'C1',
        terminalLabel: 'T1',
        purposeOfTxn: 'p'.repeat(25),
        additionalConsumerDataReq: 'A',
      },
      languageTemplate: {preference: 'en', merchantName: 'Shop VN', merchantCity: 'Hanoi'},
      crcCode: expect.stringMatching(/^[0-9A-F]{4}$/),
    });
  });

  it('a percentage fee', () => {
    const decoded = roundTrip(
      account().setTipOrConvenienceIndicator(TipOrConvenienceIndicatorType.FEE_PERCENTAGE, '5.00'),
    );
    expect(decoded.tipConvenienceIndicator).toEqual('03');
    expect(decoded.convenienceFeePercentage).toEqual('5.00');
    expect(decoded.convenienceFeeFixed).toBeUndefined();
  });

  it('a tip the customer enters, replacing a fee set before', () => {
    const decoded = roundTrip(
      account()
        .setTipOrConvenienceIndicator(TipOrConvenienceIndicatorType.FEE_FIXED, '5000')
        .setTipOrConvenienceIndicator(TipOrConvenienceIndicatorType.INPUT_TIP),
    );
    expect(decoded.tipConvenienceIndicator).toEqual('01');
    expect(decoded.convenienceFeeFixed).toBeUndefined();
  });

  it('another currency and country', () => {
    const decoded = roundTrip(account().setTxnCurrency(458).setTxnCountry('MY'));
    expect(decoded.txnCurrency).toEqual(458);
    expect(decoded.countryCode).toEqual('MY');
  });
});

describe('VietQR v1 rules: one message, in both directions', () => {
  // A valid string with top-level items replaced, written without the
  // builder's checks, so the decryptor meets the same violation.
  const ORDER = [
    '00',
    '01',
    '38',
    '52',
    '53',
    '54',
    '55',
    '56',
    '57',
    '58',
    '59',
    '60',
    '61',
    '62',
    '64',
  ];
  const beneficiary = (acquierId: string, merchantId: string) =>
    encodeItems([
      ['00', 'A000000727'],
      [
        '01',
        encodeItems([
          ['00', acquierId],
          ['01', merchantId],
        ]),
      ],
    ]);
  const DEFAULTS: Record<string, string> = {
    '00': '01',
    '01': '11',
    '38': beneficiary(BankBIN.VIETCOMBANK, '0123456789'),
    '53': '704',
    '58': 'VN',
  };
  const raw = (overrides: Record<string, string>) =>
    frame(encodeItems(ORDER.map((id) => [id, overrides[id] ?? DEFAULTS[id]])));

  it.each<[string, (b: VietQRV1Builder) => VietQRV1Builder, Record<string, string>, string]>([
    [
      'merchant name over 30',
      (b) => b.setMerchantName('N'.repeat(31)),
      {'59': 'N'.repeat(31)},
      'Length of merchant Name in QR string must be less than or equal to 30.',
    ],
    [
      'merchant city over 15',
      (b) => b.setMerchantCity('C'.repeat(16)),
      {'60': 'C'.repeat(16)},
      'Length of merchant city in QR string must be less than or equal to 15.',
    ],
    [
      'postal code over 15',
      (b) => b.setPostalCode('1'.repeat(16)),
      {'61': '1'.repeat(16)},
      'Length of postal code in QR string must be less than or equal to 15.',
    ],
    [
      'purpose of transaction over 25',
      (b) => b.setTxnDescription('x'.repeat(26)),
      {'62': encodeItems([['08', 'x'.repeat(26)]])},
      'Length of purpose of transaction in QR string must be less than or equal to 25.',
    ],
    [
      'acquirer ID not 6 digits',
      (b) =>
        b.setMerchantAccountInfo({beneficiaryOrg: {acquierId: '97040', merchantId: '0123456789'}}),
      {'38': beneficiary('97040', '0123456789')},
      'Length of acquirer ID in QR string must be equal to 6.',
    ],
    [
      'merchant ID over 19',
      (b) =>
        b.setMerchantAccountInfo({
          beneficiaryOrg: {acquierId: BankBIN.VIETCOMBANK, merchantId: '1'.repeat(20)},
        }),
      {'38': beneficiary(BankBIN.VIETCOMBANK, '1'.repeat(20))},
      'Length of merchant ID in QR string must be less than or equal to 19.',
    ],
    [
      'merchant category code not 4 digits',
      (b) => b.setMerchantCategoryCode('581'),
      {'52': '581'},
      'Length of merchant category code in QR string must be equal to 4.',
    ],
    [
      'merchant category code not numeric',
      (b) => b.setMerchantCategoryCode('abcd'),
      {'52': 'abcd'},
      'Value of merchant category code is invalid',
    ],
    [
      'currency not 3 digits',
      (b) => b.setTxnCurrency(70),
      {'53': '70'},
      'Length of currency in QR string must be equal to 3.',
    ],
    [
      'country code not 2 letters',
      (b) => b.setTxnCountry('VNM'),
      {'58': 'VNM'},
      'Length of country code in QR string must be equal to 2.',
    ],
    [
      'amount with 3 decimals',
      (b) => b.setTxnAmount(1.234),
      {'01': '12', '54': '1.234'},
      'Value of amount is invalid',
    ],
    [
      'alternate merchant name over 30',
      (b) => b.setLanguageTemplate({preference: 'en', merchantName: 'N'.repeat(31)}),
      {
        '64': encodeItems([
          ['00', 'en'],
          ['01', 'N'.repeat(31)],
        ]),
      },
      'Length of merchant name in QR string must be less than or equal to 30.',
    ],
    [
      'fixed fee missing',
      (b) => b.setTipOrConvenienceIndicator(TipOrConvenienceIndicatorType.FEE_FIXED),
      {'55': '02'},
      'value of convenience fee fixed in QR is required.',
    ],
    [
      'percentage fee missing',
      (b) => b.setTipOrConvenienceIndicator(TipOrConvenienceIndicatorType.FEE_PERCENTAGE),
      {'55': '03'},
      'value of convenience fee percentage in QR is required.',
    ],
    [
      'fixed fee not an amount',
      (b) => b.setTipOrConvenienceIndicator(TipOrConvenienceIndicatorType.FEE_FIXED, 'abc'),
      {'55': '02', '56': 'abc'},
      'Value of value of convenience fee fixed is invalid',
    ],
  ])('%s', (_, build, overrides, message) => {
    expect(() => build(account()).build()).toThrow(message);
    expect(() => decryptor.decrypt(raw(overrides))).toThrow(message);
  });

  it('accepts every value at its limit', () => {
    expect(() =>
      account()
        .setMerchantName('N'.repeat(30))
        .setMerchantCity('C'.repeat(15))
        .setPostalCode('1'.repeat(15))
        .setTxnDescription('x'.repeat(25))
        .setMerchantCategoryCode('5812')
        .setTxnAmount(1.25)
        .build(),
    ).not.toThrow();
  });

  describe('rules only the builder meets', () => {
    it('refuses a description with Vietnamese diacritics, which no reader accepts', () => {
      expect(() => account().setTxnDescription('Thanh toán đơn hàng').build()).toThrow(
        'Value of purpose of transaction is invalid',
      );
    });

    it('refuses a section longer than 99 characters, though each value is within its limit', () => {
      const long = 'x'.repeat(25);
      expect(() =>
        account()
          .setAdditionalData({
            billNumber: long,
            mobileNumber: long,
            storeLabel: long,
            purposeOfTxn: long,
          })
          .build(),
      ).toThrow('Length of additional Data in QR string must be less than or equal to 99.');
    });

    it('refuses a build with no beneficiary', () => {
      expect(() => new VietQRV1Builder().build()).toThrow(
        'Field acquirer ID in Benificiary Organization is required.',
      );
    });

    it('refuses a fee with a tip the customer enters', () => {
      expect(() =>
        account().setTipOrConvenienceIndicator(TipOrConvenienceIndicatorType.INPUT_TIP, '1000'),
      ).toThrow('A tip the customer enters (INPUT_TIP) takes no fee value.');
    });
  });
});
