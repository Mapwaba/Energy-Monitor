/**
 * Future NFC capability interface only.
 *
 * Platform & Compatibility Notes:
 * - Requires a custom Expo Development Client (not available in Expo Go).
 * - Android requires `android.permission.NFC`; iOS requires CoreNFC entitlement
 *   (`com.apple.developer.nfc.readersession.formats`) and iOS 13+.
 * - No NFC dependencies are installed in Phase B.
 */

export interface NfcTagPayload {
  tagId: string;
  ndefText: string | null;
  readAtIso: string;
}

export interface NfcService {
  isSupported(): Promise<boolean>;
  readTagOnce(): Promise<NfcTagPayload | null>;
}
