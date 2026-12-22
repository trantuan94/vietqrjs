import {VietQRFieldName, VietQrFieldID} from '../constants';
import {isANS, isNumeric} from '../utils';
import {calcCrc, encodeItems, frame} from '../tlv/tlv';
import {VietQrV1Decryptor} from './vietqrv1.decryptor';

describe('VietQrV1Decryptor', () => {
  const decryptor = new VietQrV1Decryptor();
  describe('decrypt', () => {
    it('decrypt qrpush payment product', () => {
      const qrString =
        '00020101021238580010A00000072701300006970403011621129950446040250206QRPUSH52045812530370454061800005802VN5910PHUONG CAC6005HANOI62110307NPS686963047C1B';
      const qrData = decryptor.decrypt(qrString);

      expect(qrData).toStrictEqual({
        version: '01',
        initMethod: '12',
        merchantAccInfo: {
          guid: 'A000000727',
          beneficiaryOrg: {acquierId: '970403', merchantId: '2112995044604025'},
          serviceCode: 'QRPUSH',
        },
        merchantCategoryCode: '5812',
        txnCurrency: 704,
        txnAmount: '180000',
        countryCode: 'VN',
        merchantName: 'PHUONG CAC',
        merchantCity: 'HANOI',
        additionalData: {
          storeLabel: 'NPS6869',
        },
        crcCode: '7C1B',
      });
    });

    it('decrypt qrpush payment product with RFU EMVCo field ', () => {
      const qrString =
        '00020101021238580010A00000072701300006970403011621129950446040250206QRPUSH52045812530370454061800005802VN5910PHUONG CAC6005HANOI62110307NPS68697003abc63046D58';
      const qrData = decryptor.decrypt(qrString);

      expect(qrData).toStrictEqual({
        version: '01',
        initMethod: '12',
        merchantAccInfo: {
          guid: 'A000000727',
          beneficiaryOrg: {acquierId: '970403', merchantId: '2112995044604025'},
          serviceCode: 'QRPUSH',
        },
        merchantCategoryCode: '5812',
        txnCurrency: 704,
        txnAmount: '180000',
        countryCode: 'VN',
        merchantName: 'PHUONG CAC',
        merchantCity: 'HANOI',
        additionalData: {
          storeLabel: 'NPS6869',
        },
        crcCode: '6D58',
      });
    });
    it('decrypt cash withdrawl service', () => {
      const qrData = decryptor.decrypt(
        '00020101021238500010A000000727012200069704030108123456780206QRCASH5204601153037045802VN5915NGUYEN HUU HUAN6005HANOI6105100006237052120190109155714228384707080000111164260002en0107shop vn0205Hanoi630476DA',
        {
          lean: false,
        },
      );

      expect(qrData).toStrictEqual({
        version: '01',
        initMethod: '12',
        merchantAccInfo: {
          guid: 'A000000727',
          beneficiaryOrg: {
            acquierId: '970403',
            merchantId: '12345678',
          },
          serviceCode: 'QRCASH',
        },
        merchantCategoryCode: '6011',
        txnCurrency: 704,
        txnAmount: undefined,
        tipConvenienceIndicator: undefined,
        convenienceFeeFixed: undefined,
        convenienceFeePercentage: undefined,
        countryCode: 'VN',
        merchantName: 'NGUYEN HUU HUAN',
        merchantCity: 'HANOI',
        postalCode: '10000',
        additionalData: {
          billNumber: undefined,
          mobileNumber: undefined,
          storeLabel: undefined,
          loyaltyNumber: undefined,
          referenceLabel: '201901091557142283847',
          customerLabel: undefined,
          terminalLabel: '00001111',
          purposeOfTxn: undefined,
          additionalConsumerDataReq: undefined,
        },
        languageTemplate: {
          preference: 'en',
          merchantName: 'shop vn',
          merchantCity: 'Hanoi',
        },
        crcCode: '76DA',
      });

      const qrData2 = decryptor.decrypt(
        '00020101021238500010A000000727012200069704030108123456780206QRCASH5204601153037045802VN5915NGUYEN HUU HUAN6005HANOI6105100006237052120190109155714228384707080000111164260002en0107shop vn0205Hanoi630476DA',
        {
          lean: true,
        },
      );
      expect(qrData2).toStrictEqual({
        version: '01',
        initMethod: '12',
        merchantAccInfo: {
          guid: 'A000000727',
          beneficiaryOrg: {
            acquierId: '970403',
            merchantId: '12345678',
          },
          serviceCode: 'QRCASH',
        },
        merchantCategoryCode: '6011',
        txnCurrency: 704,
        countryCode: 'VN',
        merchantName: 'NGUYEN HUU HUAN',
        merchantCity: 'HANOI',
        postalCode: '10000',
        additionalData: {
          referenceLabel: '201901091557142283847',
          terminalLabel: '00001111',
        },
        languageTemplate: {
          preference: 'en',
          merchantName: 'shop vn',
          merchantCity: 'Hanoi',
        },
        crcCode: '76DA',
      });
    });

    it('decrypt minimal qr string without additionalData or languageTemplate', () => {
      // QR produced by the builder: VIETINBANK + QRIBFTTA, no amount, no extra fields
      const qrData = decryptor.decrypt(
        '00020101021138530010A0000007270123000697041501091234567890208QRIBFTTA53037045802VN63046376',
      );
      expect(qrData.version).toEqual('01');
      expect(qrData.initMethod).toEqual('11');
      expect(qrData.txnCurrency).toEqual(704);
      expect(qrData.countryCode).toEqual('VN');
      expect(qrData.additionalData).toBeUndefined();
      expect(qrData.languageTemplate).toBeUndefined();
    });

    it('should throw error by invalid checksum', () => {
      expect(() =>
        decryptor.decrypt(
          '00020101021238500010A000000727012200069704030108123456780206QRCASH5204601153037045802VN5915NGUYEN HUU HUAN6005HANOI6105100006237052120190109155714228384707080000111164260002en0107shop vn0205Hanoi630476CD',
        ),
      ).toThrow('QR string has invalid Cyclic Redundency checksum.');
    });
    it('should throw error by validate required fields', () => {
      expect(() =>
        decryptor.decrypt(
          '01021238500010A000000727012200069704030108123456780206QRCASH5204601153037045802VN5915NGUYEN HUU HUAN6005HANOI6237052120190109155714228384707080000111163044C99',
        ),
      ).toThrow('Field version in QR string must be start with 00.');
      expect(() =>
        decryptor.decrypt(
          '00020138500010A000000727012200069704030108123456780206QRCASH5204601153037045802VN5915NGUYEN HUU HUAN6005HANOI6237052120190109155714228384707080000111163046EF0',
        ),
      ).toThrow('Field initial method in QR is required.');
      expect(() =>
        decryptor.decrypt(
          '00020101021253037045802VN5915NGUYEN HUU HUAN6005HANOI62370521201901091557142283847070800001111630447BE',
        ),
      ).toThrow('Field merchant account information in QR is required.');
      expect(() =>
        decryptor.decrypt(
          '00020101021238500010A000000727012200069704030108123456780206QRCASH520460115802VN5915NGUYEN HUU HUAN6005HANOI623705212019010915571422838470708000011116304FDB8',
        ),
      ).toThrow('Field currency in QR is required.');
      expect(() =>
        decryptor.decrypt(
          '00020101021238500010A000000727012200069704030108123456780206QRCASH5204601153037045915NGUYEN HUU HUAN6005HANOI6237052120190109155714228384707080000111163041028',
        ),
      ).toThrow('Field country code in QR is required.');
    });
    it('decrypt qrpush with INPUT_TIP (tip indicator 01)', () => {
      const base =
        '00020101021238580010A00000072701300006970403011621129950446040250206QRPUSH52045812530370454061800005502015802VN5910PHUONG CAC6005HANOI62110307NPS68696304';
      const qrString = base + calcCrc(base);
      const qrData = decryptor.decrypt(qrString);

      expect(qrData.tipConvenienceIndicator).toEqual('01');
      expect(qrData.convenienceFeeFixed).toBeUndefined();
      expect(qrData.convenienceFeePercentage).toBeUndefined();
    });

    it('decrypt qrpush with FEE_FIXED (tip indicator 02)', () => {
      const base =
        '00020101021238580010A00000072701300006970403011621129950446040250206QRPUSH5204581253037045406180000550202560450005802VN5910PHUONG CAC6005HANOI62110307NPS68696304';
      const qrString = base + calcCrc(base);
      const qrData = decryptor.decrypt(qrString);

      expect(qrData.tipConvenienceIndicator).toEqual('02');
      expect(qrData.convenienceFeeFixed).toEqual('5000');
      expect(qrData.convenienceFeePercentage).toBeUndefined();
    });

    it('decrypt qrpush with FEE_PERCENTAGE (tip indicator 03)', () => {
      const base =
        '00020101021238580010A00000072701300006970403011621129950446040250206QRPUSH520458125303704540618000055020357045.005802VN5910PHUONG CAC6005HANOI62110307NPS68696304';
      const qrString = base + calcCrc(base);
      const qrData = decryptor.decrypt(qrString);

      expect(qrData.tipConvenienceIndicator).toEqual('03');
      expect(qrData.convenienceFeePercentage).toEqual('5.00');
      expect(qrData.convenienceFeeFixed).toBeUndefined();
    });

    it('should throw error by tip or convenience', () => {
      expect(() =>
        decryptor.decrypt(
          '00020101021238580010A00000072701300006970403011621129950446040250206QRPUSH52045812530370454061800005502045802VN5910PHUONG CAC6005HANOI62110307NPS68696304A6A4',
        ),
      ).toThrow('Value of tip or convenience indicator is invalid');

      expect(() =>
        decryptor.decrypt(
          '00020101021238580010A00000072701300006970403011621129950446040250206QRPUSH520458125303704540618000055020257035.05802VN5910PHUONG CAC6005HANOI62110307NPS686963047EA0',
        ),
      ).toThrow('value of convenience fee fixed in QR is required.');

      expect(() =>
        decryptor.decrypt(
          '00020101021238580010A00000072701300006970403011621129950446040250206QRPUSH52045812530370454061800005502035605100005802VN5910PHUONG CAC6005HANOI62110307NPS6869630497BE',
        ),
      ).toThrow('value of convenience fee percentage in QR is required.');
    });
  });

  describe('decrypt: sections and field rules', () => {
    // A valid QR string with any top-level item replaced; '' omits it.
    const ORDER = ['00', '01', '38', '53', '54', '58', '59', '61', '62', '64'];
    const DEFAULTS: Record<string, string> = {
      '00': '01',
      '01': '12',
      '38': encodeItems([
        ['00', 'A000000727'],
        [
          '01',
          encodeItems([
            ['00', '970403'],
            ['01', '2112995044604025'],
          ]),
        ],
        ['02', 'QRPUSH'],
      ]),
      '53': '704',
      '58': 'VN',
    };
    const qrWith = (overrides: Record<string, string> = {}, tail = ''): string =>
      frame(encodeItems(ORDER.map((id) => [id, overrides[id] ?? DEFAULTS[id]])) + tail);

    describe('merchant account information', () => {
      it('decodes the beneficiary organization, skipping unknown items', () => {
        expect(
          decryptor.decrypt(
            qrWith({'38': '0010A0000007270138' + '00069704030116970403110123456702031114'}),
          ).merchantAccInfo,
        ).toEqual({
          guid: 'A000000727',
          beneficiaryOrg: {acquierId: '970403', merchantId: '9704031101234567'},
          serviceCode: undefined,
        });
      });

      it('decodes the service code and ignores an unknown trailing item', () => {
        expect(
          decryptor.decrypt(
            qrWith({'38': '0010A00000072701300006970403011697040311012345670208QRIBFTTC0303abc0'}),
          ).merchantAccInfo,
        ).toEqual({
          guid: 'A000000727',
          beneficiaryOrg: {acquierId: '970403', merchantId: '9704031101234567'},
          serviceCode: 'QRIBFTTC',
        });
      });

      it.each([
        [
          '0010A000000727012001169704031101234567',
          'Field acquirer ID in Benificiary Organization is required.',
        ],
        [
          '0010A00000072701100006970403',
          'Field merchant ID in Benificiary Organization is required.',
        ],
        [
          '01300006970403011697040311012345670208QRIBFTTC',
          'guid in Merchant Account Information is required.',
        ],
        [
          '0010A0000007270208QRIBFTTC',
          'beneficiary Organization in Merchant Account Information is required.',
        ],
        ['0010', 'Field guid in QR string is required.'],
      ])('refuses %p', (section, message) => {
        expect(() => decryptor.decrypt(qrWith({'38': section}))).toThrow(message);
      });
    });

    describe('language template', () => {
      it('decodes it, ignoring an unknown item and a trailing fragment', () => {
        expect(
          decryptor.decrypt(qrWith({'64': '0002en0107shop vn0205Hanoi3'})).languageTemplate,
        ).toEqual({preference: 'en', merchantName: 'shop vn', merchantCity: 'Hanoi'});
        expect(
          decryptor.decrypt(qrWith({'64': '0002en0107shop vn0305Hanoi'})).languageTemplate,
        ).toEqual({preference: 'en', merchantName: 'shop vn'});
      });

      it('includes an absent merchantCity as undefined when lean=false', () => {
        expect(
          decryptor.decrypt(qrWith({'64': '0002en0107shop vn'}), {lean: false}).languageTemplate,
        ).toEqual({preference: 'en', merchantName: 'shop vn', merchantCity: undefined});
      });

      it.each([
        ['0107shop vn0205Hanoi', 'preference in Language Template is required.'],
        ['0002en0305Hanoi', 'merchant name in Language Template is required.'],
      ])('refuses %p', (section, message) => {
        expect(() => decryptor.decrypt(qrWith({'64': section}))).toThrow(message);
      });
    });

    describe('additional data', () => {
      it('returns only present fields when lean=true (default)', () => {
        expect(decryptor.decrypt(qrWith({'62': '0107B123456'})).additionalData).toEqual({
          billNumber: 'B123456',
        });
      });

      it('returns every field, absent ones as undefined, when lean=false', () => {
        expect(
          decryptor.decrypt(qrWith({'62': '0107B123456'}), {lean: false}).additionalData,
        ).toEqual({
          billNumber: 'B123456',
          mobileNumber: undefined,
          storeLabel: undefined,
          loyaltyNumber: undefined,
          referenceLabel: undefined,
          customerLabel: undefined,
          terminalLabel: undefined,
          purposeOfTxn: undefined,
          additionalConsumerDataReq: undefined,
        });
      });

      it('decodes every field', () => {
        expect(
          decryptor.decrypt(
            qrWith({
              '62': '0106B12345021003900000010307NPS68690402100506123456060312307060011220809pay a box0901A1003abc1',
            }),
          ).additionalData,
        ).toEqual({
          billNumber: 'B12345',
          mobileNumber: '0390000001',
          storeLabel: 'NPS6869',
          loyaltyNumber: '10',
          referenceLabel: '123456',
          customerLabel: '123',
          terminalLabel: '001122',
          purposeOfTxn: 'pay a box',
          additionalConsumerDataReq: 'A',
        });
      });
    });

    describe('field rules', () => {
      it('refuses a value shorter than its declared length', () => {
        expect(() => decryptor.decrypt(qrWith({'62': '0110B12'}))).toThrow(
          'Length of bill Number is not equal to defined length in QR string.',
        );
      });

      it('refuses a value longer than the maximum', () => {
        expect(() => decryptor.decrypt(qrWith({'59': 'N'.repeat(31)}))).toThrow(
          'Length of merchant Name in QR string must be less than or equal to 30.',
        );
      });

      it('refuses a value of the wrong fixed length', () => {
        expect(() => decryptor.decrypt(qrWith({'53': '70'}))).toThrow(
          'Length of currency in QR string must be equal to 3.',
        );
      });

      it('refuses a value its validator rejects', () => {
        expect(() => decryptor.decrypt(qrWith({'53': 'VN0'}))).toThrow(
          'Value of currency is invalid',
        );
      });

      it('refuses an invalid length on a known field', () => {
        expect(() => decryptor.decrypt(qrWith({}, '61a501112'))).toThrow(
          'Length of postal code in QR string is invalid.',
        );
      });

      it('refuses an invalid length on an unknown field, naming the section', () => {
        expect(() => decryptor.decrypt(qrWith({}, '781a00'))).toThrow(
          'Length of unknown field ID 78 of QR is invalid.',
        );
        expect(() => decryptor.decrypt(qrWith({'62': '781a00'}))).toThrow(
          'Length of unknown field ID 78 in Additional Data field of QR is invalid.',
        );
      });

      it('reports the first error in input order', () => {
        expect(() => decryptor.decrypt(qrWith({'53': 'VN0'}, '781a00'))).toThrow(
          'Value of currency is invalid',
        );
      });
    });

    it('refuses a string whose CRC matches but which does not end in the CRC item', () => {
      const payload = encodeItems(ORDER.map((id) => [id, DEFAULTS[id]]));
      expect(decryptor.isValidChecksum(payload + calcCrc(payload))).toBe(false);
      expect(() => decryptor.decrypt(payload + calcCrc(payload))).toThrow(
        'QR string has invalid Cyclic Redundency checksum.',
      );
    });
  });

  describe('deprecated methods (removed in v3.0.0) still answer as before', () => {
    it('decryptBeneficiaryOrg', () => {
      expect(decryptor.decryptBeneficiaryOrg('00069704030116970403110123456702031114')).toEqual({
        acquierId: '970403',
        merchantId: '9704031101234567',
      });
    });

    it('decryptMerchantAccInfo', () => {
      expect(decryptor.decryptMerchantAccInfo('0010A000000727012300069704030109123456789')).toEqual(
        {
          guid: 'A000000727',
          beneficiaryOrg: {acquierId: '970403', merchantId: '123456789'},
          serviceCode: undefined,
        },
      );
    });

    it('decryptLanguageTemplate', () => {
      expect(decryptor.decryptLanguageTemplate('0002en0107shop vn0205Hanoi')).toEqual({
        preference: 'en',
        merchantName: 'shop vn',
        merchantCity: 'Hanoi',
      });
    });

    it('decryptAdditionalData', () => {
      expect(decryptor.decryptAdditionalData('0107B123456')).toEqual({billNumber: 'B123456'});
    });

    it('validateQrItem', () => {
      expect(() =>
        decryptor.validateQrItem('VN0', 3, 'currency code', {
          fixedLength: 3,
          customValidate: isNumeric,
        }),
      ).toThrow('Value of currency code is invalid');
    });

    it('readQrItem', () => {
      expect(
        decryptor.readQrItem({
          fieldId: VietQrFieldID.VERSION,
          fieldName: VietQRFieldName.VERSION,
          rawValue: '0002015802VN',
          required: true,
        }),
      ).toEqual({
        fieldId: '00',
        fieldName: 'version',
        value: '01',
        length: 2,
        nextRawValue: '5802VN',
      });
      expect(() =>
        decryptor.readQrItem({
          fieldId: VietQrFieldID.POSTAL_CODE,
          fieldName: VietQRFieldName.POSTAL_CODE,
          rawValue: '61a501112',
        }),
      ).toThrow('Length of postal code in QR string is invalid.');
    });

    it('decryptQrItem', () => {
      expect(
        decryptor.decryptQrItem(
          '010501234',
          VietQrFieldID.POSTAL_CODE,
          VietQRFieldName.POSTAL_CODE,
          {
            required: false,
            customValidate: isANS,
          },
        ),
      ).toEqual({fieldId: VietQrFieldID.POSTAL_CODE, nextRawValue: '010501234'});
    });

    it('ignoreUnknownQrItem', () => {
      expect(decryptor.ignoreUnknownQrItem('7803abc5802VN', '')).toEqual('5802VN');
      expect(() => decryptor.ignoreUnknownQrItem('781a00', 'Additional Data')).toThrow(
        'Length of unknown field ID 78 in Additional Data field of QR is invalid.',
      );
    });
  });

  describe('isValidChecksum', () => {
    it('should return consistent results on repeated calls (regression: stateful regex)', () => {
      const validQr =
        '00020101021138570010A00000072701270006970403011200110123456780208QRIBFTTA53037045802VN6304F4E5';
      expect(decryptor.isValidChecksum(validQr)).toBeTruthy();
      expect(decryptor.isValidChecksum(validQr)).toBeTruthy();
      expect(decryptor.isValidChecksum(validQr)).toBeTruthy();
    });

    it('should return true', () => {
      expect(
        decryptor.isValidChecksum(
          '00020101021238500010A000000727012200069704030108123456780206QRCASH5204601153037045802VN5915NGUYEN HUU HUAN6005HANOI6105100006237052120190109155714228384707080000111164260002en0107shop vn0205Hanoi630476DA',
        ),
      ).toBeTruthy();
    });
    it('should return false', () => {
      // False by checksum value wrong length.
      expect(
        decryptor.isValidChecksum(
          '00020101021238500010A000000727012200069704030108123456780206QRCASH5204601153037045802VN5915NGUYEN HUU HUAN6005HANOI6105100006237052120190109155714228384707080000111164260002en0107shop vn0205Hanoi630476',
        ),
      ).toBeFalsy();
      // False by cannot find checksum field
      expect(
        decryptor.isValidChecksum(
          '00020101021238500010A000000727012200069704030108123456780206QRCASH5204601153037045802VN5915NGUYEN HUU HUAN6005HANOI6105100006237052120190109155714228384707080000111164260002en0107shop vn0205Hanoi',
        ),
      ).toBeFalsy();
      // false by invalid CRC checksum
      expect(
        decryptor.isValidChecksum(
          '00020101021238500010A000000727012200069704030108123456780206QRCASH5204601153037045802VN5915NGUYEN HUU HUAN6005HANOI6105100006237052120190109155714228384707080000111164260002en0107shop vn0205Hanoi630476AC',
        ),
      ).toBeFalsy();
      // false by checksum field wrong position
      expect(
        decryptor.isValidChecksum(
          '00020101021238500010A000000727012200069704030108123456780206QRCASH5204601153037045802VN5915NGUYEN HUU HUAN6005HANOI61051000062370521201901091557142283847070800001111630476DA64260002en0107shop vn0205Hanoi',
        ),
      ).toBeFalsy();
    });
  });
});
