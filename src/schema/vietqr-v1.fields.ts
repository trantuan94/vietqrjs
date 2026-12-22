import {
  AdditionalDataFieldID,
  AdditionalDataFieldName,
  BeneficaryOrganizationFieldID,
  BeneficaryOrganizationFieldName,
  LanguageTemplateFieldID,
  LanguageTemplateFieldName,
  MerchantAccInfoFieldID,
  MerchantAccInfoFieldName,
  TipOrConvenienceIndicatorType,
  VietQRFieldName,
  VietQrFieldID,
} from '../constants';
import {
  isANS,
  isFloatingPointAmount,
  isNumeric,
  isServiceCode,
  isTipOrConvenienceIndicator,
} from '../utils';

/**
 * Every VietQR v1 field, declared once. Encoding walks these in order;
 * decoding validates each item against them. The rules apply in both
 * directions, so what the builder writes the decryptor accepts.
 */
export interface FieldSpec {
  id: string;
  /** The property holding the value in `IVietQrDataV1` or its nested object. */
  key: string;
  /** The name error messages use. */
  name: string;
  fixedLength?: number;
  maxLength?: number;
  validate?: (value: string) => boolean;
  /** Present-but-empty is allowed (reachable only when decoding). */
  mayBeEmpty?: true;
  /** Must be present in its section. */
  required?: true;
  /** Must be present while the sibling `id` holds `equals`. */
  requiredWhen?: {id: string; equals: string};
  /** Kept in a lean result even when absent. */
  keepWhenEmpty?: true;
  /** Turns the decoded string into the result's value. */
  parse?: (value: string) => unknown;
  /** The field's value is itself a section of items. */
  section?: SectionSpec;
}

export interface SectionSpec {
  /** Names the section in the message for an unknown item of invalid length. */
  context: string;
  /** The message when a `required` field is absent. */
  missing: (name: string) => string;
  /** The message when a `requiredWhen` field is absent. */
  missingWhen?: (name: string) => string;
  fields: FieldSpec[];
}

const BENEFICIARY_ORGANIZATION: SectionSpec = {
  context: 'Benificiary Organization',
  missing: (name) => `Field ${name} in Benificiary Organization is required.`,
  fields: [
    {
      id: BeneficaryOrganizationFieldID.ACQUIER_ID,
      key: 'acquierId',
      name: BeneficaryOrganizationFieldName.ACQUIER_ID,
      fixedLength: 6,
      required: true,
    },
    {
      id: BeneficaryOrganizationFieldID.MERCHANT_ID,
      key: 'merchantId',
      name: BeneficaryOrganizationFieldName.MERCHANT_ID,
      maxLength: 19,
      required: true,
    },
  ],
};

const MERCHANT_ACCOUNT_INFORMATION: SectionSpec = {
  context: 'Merchant Account Information',
  missing: (name) => `${name} in Merchant Account Information is required.`,
  fields: [
    {
      id: MerchantAccInfoFieldID.GUID,
      key: 'guid',
      name: MerchantAccInfoFieldName.GUID,
      maxLength: 32,
      validate: isANS,
      required: true,
    },
    {
      id: MerchantAccInfoFieldID.BENEFICIARY_ORGANIZATION,
      key: 'beneficiaryOrg',
      name: MerchantAccInfoFieldName.BENEFICIARY_ORGANIZATION,
      maxLength: 99,
      validate: isANS,
      required: true,
      section: BENEFICIARY_ORGANIZATION,
    },
    {
      id: MerchantAccInfoFieldID.SERVICE_CODE,
      key: 'serviceCode',
      name: MerchantAccInfoFieldName.SERVICE_CODE,
      maxLength: 10,
      validate: isServiceCode,
      keepWhenEmpty: true,
    },
  ],
};

const additionalDataField = (id: string, key: string, name: string): FieldSpec => ({
  id,
  key,
  name,
  maxLength: 25,
  validate: isANS,
  mayBeEmpty: true,
});

const ADDITIONAL_DATA: SectionSpec = {
  context: 'Additional Data',
  missing: (name) => `${name} in Additional Data is required.`,
  fields: [
    additionalDataField(
      AdditionalDataFieldID.BILL_NUMBER,
      'billNumber',
      AdditionalDataFieldName.BILL_NUMBER,
    ),
    additionalDataField(
      AdditionalDataFieldID.MOBILE_NUMBER,
      'mobileNumber',
      AdditionalDataFieldName.MOBILE_NUMBER,
    ),
    additionalDataField(
      AdditionalDataFieldID.STORE_LABEL,
      'storeLabel',
      AdditionalDataFieldName.STORE_LABEL,
    ),
    additionalDataField(
      AdditionalDataFieldID.LOYALTY_NUMBER,
      'loyaltyNumber',
      AdditionalDataFieldName.LOYALTY_NUMBER,
    ),
    additionalDataField(
      AdditionalDataFieldID.REFERENCE_LABEL,
      'referenceLabel',
      AdditionalDataFieldName.REFERENCE_LABEL,
    ),
    additionalDataField(
      AdditionalDataFieldID.CUSTOMER_LABEL,
      'customerLabel',
      AdditionalDataFieldName.CUSTOMER_LABEL,
    ),
    additionalDataField(
      AdditionalDataFieldID.TERMINAL_LABEL,
      'terminalLabel',
      AdditionalDataFieldName.TERMINAL_LABEL,
    ),
    additionalDataField(
      AdditionalDataFieldID.PURPOSE_OF_TRANSACTION,
      'purposeOfTxn',
      AdditionalDataFieldName.PURPOSE_OF_TRANSACTION,
    ),
    additionalDataField(
      AdditionalDataFieldID.ADDITIONAL_CONSUMER_DATA_REQUEST,
      'additionalConsumerDataReq',
      AdditionalDataFieldName.ADDITIONAL_CONSUMER_DATA_REQUEST,
    ),
  ],
};

const LANGUAGE_TEMPLATE: SectionSpec = {
  context: 'Merchant Information Language Template',
  missing: (name) => `${name} in Language Template is required.`,
  fields: [
    {
      id: LanguageTemplateFieldID.LANGUAGE_PREFERENCE,
      key: 'preference',
      name: LanguageTemplateFieldName.LANGUAGE_PREFERENCE,
      fixedLength: 2,
      validate: isANS,
      required: true,
    },
    {
      id: LanguageTemplateFieldID.ALTERNATE_MERCHANT_NAME,
      key: 'merchantName',
      name: LanguageTemplateFieldName.ALTERNATE_MERCHANT_NAME,
      maxLength: 30,
      validate: isANS,
      required: true,
    },
    {
      id: LanguageTemplateFieldID.ALTERNATE_MERCHANT_CITY,
      key: 'merchantCity',
      name: LanguageTemplateFieldName.ALTERNATE_MERCHANT_CITY,
      maxLength: 15,
      mayBeEmpty: true,
    },
  ],
};

/** ID 00 opens every string, so it is read from the head rather than as a field among fields. */
export const VERSION_FIELD: FieldSpec = {
  id: VietQrFieldID.VERSION,
  key: 'version',
  name: VietQRFieldName.VERSION,
  fixedLength: 2,
  validate: isNumeric,
  required: true,
};

/** The fields after the version, in encoding order. The CRC (ID 63) is the frame's, not a field. */
export const VIETQR_V1: SectionSpec = {
  context: '',
  missing: (name) => `Field ${name} in QR is required.`,
  missingWhen: (name) => `${name} in QR is required.`,
  fields: [
    {
      id: VietQrFieldID.INITIAL_METHOD,
      key: 'initMethod',
      name: VietQRFieldName.INITIAL_METHOD,
      fixedLength: 2,
      validate: isNumeric,
      required: true,
    },
    {
      id: VietQrFieldID.MERCHANT_ACCOUNT_INFO,
      key: 'merchantAccInfo',
      name: VietQRFieldName.MERCHANT_ACCOUNT_INFO,
      maxLength: 99,
      required: true,
      section: MERCHANT_ACCOUNT_INFORMATION,
    },
    {
      id: VietQrFieldID.MERCHANT_CATEGORY_CODE,
      key: 'merchantCategoryCode',
      name: VietQRFieldName.MERCHANT_CATEGORY_CODE,
      fixedLength: 4,
      validate: isNumeric,
      mayBeEmpty: true,
      keepWhenEmpty: true,
    },
    {
      id: VietQrFieldID.TRANSACTION_CURRENCY,
      key: 'txnCurrency',
      name: VietQRFieldName.TRANSACTION_CURRENCY,
      fixedLength: 3,
      validate: isNumeric,
      required: true,
      parse: Number,
    },
    {
      id: VietQrFieldID.TRANSACTION_AMOUNT,
      key: 'txnAmount',
      name: VietQRFieldName.TRANSACTION_AMOUNT,
      maxLength: 13,
      validate: isFloatingPointAmount,
    },
    {
      id: VietQrFieldID.TIP_OR_CONVENIENCE_INDICATOR,
      key: 'tipConvenienceIndicator',
      name: VietQRFieldName.TIP_OR_CONVENIENCE_INDICATOR,
      fixedLength: 2,
      validate: isTipOrConvenienceIndicator,
      mayBeEmpty: true,
    },
    {
      id: VietQrFieldID.CONVENIENCE_FEE_FIXED,
      key: 'convenienceFeeFixed',
      name: VietQRFieldName.CONVENIENCE_FEE_FIXED,
      maxLength: 13,
      validate: isFloatingPointAmount,
      mayBeEmpty: true,
      requiredWhen: {
        id: VietQrFieldID.TIP_OR_CONVENIENCE_INDICATOR,
        equals: TipOrConvenienceIndicatorType.FEE_FIXED,
      },
    },
    {
      id: VietQrFieldID.CONVENIENCE_FEE_PERCENTAGE,
      key: 'convenienceFeePercentage',
      name: VietQRFieldName.CONVENIENCE_FEE_PERCENTAGE,
      maxLength: 5,
      mayBeEmpty: true,
      requiredWhen: {
        id: VietQrFieldID.TIP_OR_CONVENIENCE_INDICATOR,
        equals: TipOrConvenienceIndicatorType.FEE_PERCENTAGE,
      },
    },
    {
      id: VietQrFieldID.COUNTRY_CODE,
      key: 'countryCode',
      name: VietQRFieldName.COUNTRY_CODE,
      fixedLength: 2,
      required: true,
    },
    {
      id: VietQrFieldID.MERCHANT_NAME,
      key: 'merchantName',
      name: VietQRFieldName.MERCHANT_NAME,
      maxLength: 30,
      validate: isANS,
    },
    {
      id: VietQrFieldID.MERCHANT_CITY,
      key: 'merchantCity',
      name: VietQRFieldName.MERCHANT_CITY,
      maxLength: 15,
      validate: isANS,
    },
    {
      id: VietQrFieldID.POSTAL_CODE,
      key: 'postalCode',
      name: VietQRFieldName.POSTAL_CODE,
      maxLength: 15,
      validate: isANS,
    },
    {
      id: VietQrFieldID.ADDITIONAL_DATA,
      key: 'additionalData',
      name: VietQRFieldName.ADDITIONAL_DATA,
      maxLength: 99,
      validate: isANS,
      section: ADDITIONAL_DATA,
    },
    {
      id: VietQrFieldID.LANGUAGE_TEMPLATE,
      key: 'languageTemplate',
      name: VietQRFieldName.LANGUAGE_TEMPLATE,
      maxLength: 99,
      validate: isANS,
      section: LANGUAGE_TEMPLATE,
    },
  ],
};
