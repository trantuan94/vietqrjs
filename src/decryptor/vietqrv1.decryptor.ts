import {IDecryptedQrDataOptions, IVietQrDataV1} from '../interfaces';
import {decodeVietQr} from '../schema/vietqr-v1';
import {unframe} from '../tlv/tlv';

export class VietQrV1Decryptor {
  /**
   * Whether the string ends in the CRC item (`6304` + 4 hex digits) and that
   * CRC matches everything before it.
   */
  isValidChecksum(qrString: string): boolean {
    return unframe(qrString) !== undefined;
  }

  /**
   * Function to decrypt the QR string scanned from QR code
   * @param qrString - the qr string you want to decrypt
   * @param options - the output options of decrypted qr data
   * @returns IVietQrDataV1
   */
  decrypt(qrString: string, options?: IDecryptedQrDataOptions): IVietQrDataV1 {
    return decodeVietQr(qrString, options);
  }
}
