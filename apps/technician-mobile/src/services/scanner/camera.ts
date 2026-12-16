/**
 * Camera permission and barcode/QR scanning abstraction.
 * Enforces the mandatory 11-digit numeric CI reference standard: ^[0-9]{11}$.
 * Native scanning is not operational until expo-camera is wired and tested on device.
 */

export const CI_REFERENCE_PATTERN = /^[0-9]{11}$/;

export function isValidCiReference(value: string): boolean {
  return CI_REFERENCE_PATTERN.test(value.trim());
}

export type CameraPermissionStatus = 'undetermined' | 'granted' | 'denied';

export interface BarcodeScanResult {
  rawValue: string;
  format: 'QR' | 'EAN13' | 'CODE128' | 'OTHER';
  isValidCiReference: boolean;
  scannedAtIso: string;
}

export interface CameraScannerService {
  getPermissionStatus(): Promise<CameraPermissionStatus>;
  requestPermission(): Promise<CameraPermissionStatus>;
  parseScan(rawValue: string, format: BarcodeScanResult['format']): BarcodeScanResult;
}
