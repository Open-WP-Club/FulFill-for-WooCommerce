import {useState, useCallback, useRef, useEffect} from 'react';
import type {Barcode} from 'react-native-vision-camera-barcode-scanner';

interface UseBarcodeScannerOptions {
  onScan: (barcode: string) => void;
  cooldownMs?: number;
}

export function useBarcodeScanner({
  onScan,
  cooldownMs = 1500,
}: UseBarcodeScannerOptions) {
  const [isActive, setIsActive] = useState(true);
  const lastScannedRef = useRef<string | null>(null);
  const cooldownRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (cooldownRef.current) {
        clearTimeout(cooldownRef.current);
      }
    };
  }, []);

  const handleCodeScanned = useCallback(
    (codes: Barcode[]) => {
      if (!isActive || codes.length === 0) {
        return;
      }

      const code = codes[0];
      const value = code.rawValue;

      if (!value || value === lastScannedRef.current) {
        return;
      }

      lastScannedRef.current = value;
      setIsActive(false);
      onScan(value);

      cooldownRef.current = setTimeout(() => {
        lastScannedRef.current = null;
        setIsActive(true);
      }, cooldownMs);
    },
    [isActive, onScan, cooldownMs],
  );

  const resetScanner = useCallback(() => {
    if (cooldownRef.current) {
      clearTimeout(cooldownRef.current);
    }
    lastScannedRef.current = null;
    setIsActive(true);
  }, []);

  return {
    isActive,
    handleCodeScanned,
    resetScanner,
    setIsActive,
  };
}
