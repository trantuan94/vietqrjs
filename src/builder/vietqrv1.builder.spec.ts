import {BankBIN, MerchantCategoryCode, ServiceCode} from '../constants';
import {VietQrV1Decryptor} from '../decryptor';
import {VietQRV1Builder} from './vietqrv1.builder';

describe('VietQRV1Builder', () => {
  const vietqr = new VietQRV1Builder();

  beforeEach(() => {
    vietqr.refresh();
  });

  describe('quickBuild', () => {
    it('render static qr string with service code account number type success', () => {
      const qrString = vietqr
        .quickBuild({
          acquierId: BankBIN.VIETINBANK, // ID DVCNTT
          merchantId: '123456789', // Tài khoản/Số thẻ thụ hưởng
          serviceCode: ServiceCode.BY_ACCOUNT_NUMBER,
        })
        .getQrString();
      expect(qrString).toEqual(
        '00020101021138530010A0000007270123000697041501091234567890208QRIBFTTA53037045802VN63046376',
      );
    });

    it('render static qr string with service code card number type success', () => {
      const qrString = vietqr
        .quickBuild({
          acquierId: BankBIN.VIETCOMBANK, // ID DVCNTT
          merchantId: '123456789012', // Tài khoản/Số thẻ thụ hưởng
          serviceCode: ServiceCode.BY_CARD_NUMBER,
          amount: 120000,
          txnDescription: 'Pay a box',
        })
        .getQrString();
      expect(qrString).toContain(ServiceCode.BY_CARD_NUMBER);
      expect(qrString).toEqual(
        '00020101021238560010A0000007270126000697043601121234567890120208QRIBFTTC530370454061200005802VN62130809Pay a box6304B8EC',
      );
    });

    it('render static qr string with service cash withdrawl', () => {
      const qrString = vietqr
        .setMerchantAccountInfo({
          beneficiaryOrg: {
            acquierId: BankBIN.ACB,
            merchantId: '12345678', // ATM ID
          },
          serviceCode: ServiceCode.BY_CASH_WITHDRAWL_SERVICE,
        })
        .setMerchantName('NGUYEN VAN A')
        .setMerchantCity('HA NOI')
        .setMerchantCategoryCode(
          MerchantCategoryCode.FINANCIAL_INSTITUTIONS_WITH_CASH_DISBURSEMENTS,
        )
        .setAdditionalData({
          referenceLabel: '201901091557142283847',
          terminalLabel: '00001111',
        })
        .build()
        .getQrString();

      expect(qrString).toEqual(
        '00020101021138500010A000000727012200069704160108123456780206QRCASH5204601153037045802VN5912NGUYEN VAN A6006HA NOI6237052120190109155714228384707080000111163049CE4',
      );
      expect(qrString).toContain('QRCASH');
    });
  });

  describe('build', () => {
    it('refuses a value longer than 99 characters, which a TLV length cannot express', () => {
      const builder = new VietQRV1Builder().setMerchantAccountInfo({
        beneficiaryOrg: {acquierId: BankBIN.VIETCOMBANK, merchantId: '0123456789'},
      });
      expect(() => builder.setTxnDescription('x'.repeat(100)).build()).toThrow(
        'Value of field ID 08 is 100 characters long; at most 99 are allowed.',
      );
    });

    it('render static qr string with minimal input (no amount, no description)', () => {
      const qrString = vietqr
        .quickBuild({
          acquierId: BankBIN.VIETCOMBANK,
          merchantId: '123456789',
        })
        .getQrString();
      expect(qrString).toContain('010211'); // static mode (no amount)
      expect(qrString).toContain('QRIBFTTA'); // default service code
      expect(new VietQrV1Decryptor().isValidChecksum(qrString)).toBeTruthy();
    });

    it('render static qr string with service cash withdrawl', () => {
      const qrString = vietqr
        .setMerchantAccountInfo({
          beneficiaryOrg: {
            acquierId: BankBIN.ACB,
            merchantId: '12345678', // ATM ID
          },
          serviceCode: ServiceCode.BY_CASH_WITHDRAWL_SERVICE,
        })
        .setMerchantName('NGUYEN VAN A')
        .setMerchantCity('HA NOI')
        .setTxnCurrency()
        .setTxnCountry()
        .setMerchantCategoryCode(
          MerchantCategoryCode.FINANCIAL_INSTITUTIONS_WITH_CASH_DISBURSEMENTS,
        )
        .setAdditionalData({
          referenceLabel: '201901091557142283847',
          terminalLabel: '00001111',
        })
        .build()
        .getQrString();

      expect(qrString).toEqual(
        '00020101021138500010A000000727012200069704160108123456780206QRCASH5204601153037045802VN5912NGUYEN VAN A6006HA NOI6237052120190109155714228384707080000111163049CE4',
      );
      expect(qrString).toContain('QRCASH');
    });

    it('should use custom currency and country code', () => {
      const qrString = vietqr
        .setMerchantAccountInfo({
          beneficiaryOrg: {
            acquierId: BankBIN.VIETCOMBANK,
            merchantId: '123456789',
          },
        })
        .setTxnCurrency(458) // MYR
        .setTxnCountry('MY')
        .build()
        .getQrString();
      expect(qrString).toContain('5303458'); // field 53, len 03, value 458
      expect(qrString).toContain('5802MY'); // field 58, len 02, value MY
      expect(new VietQrV1Decryptor().isValidChecksum(qrString)).toBeTruthy();
    });

    it('refresh should reset dynamic mode to static', () => {
      vietqr.quickBuild({
        acquierId: BankBIN.VIETINBANK,
        merchantId: '123456789',
        amount: 100000,
      });
      expect(vietqr.getQrString()).toContain('010212'); // dynamic after amount

      vietqr.refresh();
      vietqr
        .setMerchantAccountInfo({
          beneficiaryOrg: {
            acquierId: BankBIN.VIETINBANK,
            merchantId: '123456789',
          },
        })
        .build();
      expect(vietqr.getQrString()).toContain('010211'); // static after refresh
      expect(vietqr.getQrString()).toContain('5303704'); // default VND currency
    });

    it('render dynamic qr string with service payment product', () => {
      const qrString = vietqr
        .setMerchantAccountInfo({
          beneficiaryOrg: {
            acquierId: BankBIN.ACB,
            merchantId: '12345678', // ATM ID
          },
          serviceCode: ServiceCode.BY_PRODUCT_PAYMENT_SERVICE,
        })
        .setMerchantCategoryCode(MerchantCategoryCode.EATING_PLACES_AND_RESTAURANTS)
        .setTxnAmount(120000)
        .setMerchantName('CUA HANG TIEN LOI')
        .setMerchantCity('HA NOI')
        .setPostalCode('10000')
        .setAdditionalData({
          billNumber: 'B123456',
          mobileNumber: '0390000001',
          storeLabel: 'NPS6869',
          loyaltyNumber: '10',
          referenceLabel: 'abc',
          customerLabel: 'C1123',
          terminalLabel: 'aac123',
          purposeOfTxn: 'pay a box',
          additionalConsumerDataReq: 'A',
        })
        .setLanguageTemplate({
          preference: 'en',
          merchantName: 'Shop VN',
          merchantCity: 'Hanoi',
        })
        .build()
        .getQrString();

      expect(qrString).toEqual(
        '00020101021238500010A000000727012200069704160108123456780206QRPUSH52045812530370454061200005802VN5917CUA HANG TIEN LOI6006HA NOI61051000062860107B123456021003900000010307NPS68690402100503abc0605C11230706aac1230809pay a box0901A64260002en0107Shop VN0205Hanoi63041F97',
      );
    });
  });

  describe('generateQR', () => {
    it('generate base64 png image with default options', async () => {
      const qrBase64Image = await vietqr
        .quickBuild({
          acquierId: BankBIN.VIETINBANK,
          merchantId: '123456789',
          serviceCode: ServiceCode.BY_ACCOUNT_NUMBER,
        })
        .generateQR(); // no options — exercises all default values
      expect(qrBase64Image).toMatch(/^data:image\/png;base64,/);
    });

    it('generate base64 png image', async () => {
      const qrBase64Image = await vietqr
        .quickBuild({
          acquierId: BankBIN.TP_BANK, // ID DVCNTT
          merchantId: '123456789', // Tài khoản/Số thẻ thụ hưởng
          serviceCode: ServiceCode.BY_ACCOUNT_NUMBER,
        })
        .generateQR({
          width: 300,
          margin: 2,
          color: '#555555',
          bgColor: '#EEEEEE',
        });
      const png = Buffer.from(qrBase64Image!.replace(/^data:image\/png;base64,/, ''), 'base64');
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([300, 300]);
    });
  });
});
