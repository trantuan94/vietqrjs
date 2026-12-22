import {
  GUID,
  VietQrVersion,
  VietQrInitiateMethod,
  ServiceCode,
  TipOrConvenienceIndicatorType,
  DEFAULT_CURRENCY,
  DEFAULT_COUNTRY_CODE,
} from '../constants/index';
import {
  IVietQrDataV1,
  IBasicVietQrData,
  IMerchantAccountInfo,
  IAdditionalData,
  ILanguageTemplate,
  IGenerateQROptions,
} from '../interfaces/index';
import {createQRCode} from '../utils';
import {encodeVietQr} from '../schema/vietqr-v1';

export class VietQRV1Builder {
  private data: IVietQrDataV1;
  private qrString: string;

  constructor() {
    this.initData();
  }

  private initData(): VietQRV1Builder {
    this.data = {
      version: VietQrVersion.V1, // ID 00
      initMethod: VietQrInitiateMethod.STATIC, // ID 01
      merchantAccInfo: {
        // ID = 38
        guid: GUID.NAPAS, // ID 38 - 00 (Required Field)
        beneficiaryOrg: {
          // ID 38 - 01 (Required Field)
          acquierId: '',
          merchantId: '',
        },
        serviceCode: ServiceCode.BY_ACCOUNT_NUMBER, // ID 38 - 02 (Conditional Field)
      },
      merchantCategoryCode: undefined, // ID 52
      txnCurrency: DEFAULT_CURRENCY, // ID 53
      txnAmount: undefined, // ID 54
      tipConvenienceIndicator: undefined, // ID 55
      convenienceFeeFixed: undefined, // ID 56
      convenienceFeePercentage: undefined, // ID 57
      countryCode: DEFAULT_COUNTRY_CODE, // ID 58
      merchantName: undefined, // ID 59
      merchantCity: undefined, // ID 60
      postalCode: undefined, // ID 61
      additionalData: undefined, // ID 62
      languageTemplate: undefined, // ID 64
      crcCode: '', // ID 63
    };

    return this;
  }

  public setMerchantAccountInfo(info: IMerchantAccountInfo): VietQRV1Builder {
    const {
      beneficiaryOrg,
      guid = this.data.merchantAccInfo?.guid || GUID.NAPAS,
      serviceCode = this.data.merchantAccInfo?.serviceCode || ServiceCode.BY_ACCOUNT_NUMBER,
    } = info;
    this.data.merchantAccInfo = {
      guid,
      beneficiaryOrg,
      serviceCode,
    };

    return this;
  }

  public setMerchantName(merchantName: string): VietQRV1Builder {
    this.data.merchantName = merchantName;

    return this;
  }

  public setMerchantCity(merchantCity: string): VietQRV1Builder {
    this.data.merchantCity = merchantCity;

    return this;
  }

  public setPostalCode(postalCode: string): VietQRV1Builder {
    this.data.postalCode = postalCode;

    return this;
  }

  public setTxnAmount(amount: number): VietQRV1Builder {
    this.data.txnAmount = amount.toString();
    this.data.initMethod = VietQrInitiateMethod.DYNAMIC;

    return this;
  }

  public setTxnDescription(description: string): VietQRV1Builder {
    this.data.additionalData = {
      ...this.data.additionalData,
      purposeOfTxn: description,
    };

    return this;
  }

  public setTxnCurrency(currencyCode: number = DEFAULT_CURRENCY): VietQRV1Builder {
    this.data.txnCurrency = currencyCode;

    return this;
  }

  public setTxnCountry(countryCode: string = DEFAULT_COUNTRY_CODE): VietQRV1Builder {
    this.data.countryCode = countryCode;

    return this;
  }

  public setAdditionalData(additionalData: IAdditionalData): VietQRV1Builder {
    this.data.additionalData = {
      ...this.data.additionalData,
      ...additionalData,
    };

    return this;
  }

  public setLanguageTemplate(languageTemplate: ILanguageTemplate): VietQRV1Builder {
    this.data.languageTemplate = languageTemplate;

    return this;
  }

  /**
   * Field 55, with the fee it calls for: an amount for `FEE_FIXED` (field 56),
   * a percentage for `FEE_PERCENTAGE` (field 57), none for `INPUT_TIP`.
   * Replaces any indicator and fee set before.
   */
  public setTipOrConvenienceIndicator(
    indicator: TipOrConvenienceIndicatorType,
    fee?: string,
  ): VietQRV1Builder {
    if (indicator === TipOrConvenienceIndicatorType.INPUT_TIP && fee !== undefined) {
      throw new Error('A tip the customer enters (INPUT_TIP) takes no fee value.');
    }
    this.data.tipConvenienceIndicator = indicator;
    this.data.convenienceFeeFixed =
      indicator === TipOrConvenienceIndicatorType.FEE_FIXED ? fee : undefined;
    this.data.convenienceFeePercentage =
      indicator === TipOrConvenienceIndicatorType.FEE_PERCENTAGE ? fee : undefined;

    return this;
  }

  public setMerchantCategoryCode(mcc: string): VietQRV1Builder {
    this.data.merchantCategoryCode = mcc;
    return this;
  }

  public refresh(): VietQRV1Builder {
    this.initData();

    return this;
  }

  public quickBuild(input: IBasicVietQrData): VietQRV1Builder {
    const {
      acquierId,
      merchantId,
      serviceCode = ServiceCode.BY_ACCOUNT_NUMBER,
      amount,
      txnDescription,
    } = input;
    this.setMerchantAccountInfo({
      beneficiaryOrg: {
        acquierId,
        merchantId,
      },
      serviceCode: serviceCode,
    });

    if (amount && amount > 0) {
      this.setTxnAmount(amount);
    }

    if (txnDescription && txnDescription !== '') {
      this.setTxnDescription(txnDescription);
    }

    return this.build();
  }

  /**
   * Encodes the data set so far. Throws, with the message the decryptor would
   * give, on any value a VietQR reader would refuse.
   */
  public build(): VietQRV1Builder {
    this.qrString = encodeVietQr(this.data);

    return this;
  }

  public getQrString(): string {
    return this.qrString;
  }

  public async generateQR(options?: IGenerateQROptions) {
    try {
      return await createQRCode(this.qrString, options);
    } catch (err) {
      console.error(err);
    }
  }
}
