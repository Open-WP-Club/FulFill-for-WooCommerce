import React, {useEffect, useState} from 'react';
import {StyleSheet, View, Text, Linking} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';
import {
  useBarcodeScannerOutput,
  type Barcode,
  type TargetBarcodeFormat,
} from 'react-native-vision-camera-barcode-scanner';
import {Button} from '../common/Button';

interface CameraViewProps {
  isActive: boolean;
  torch?: boolean;
  onCodeScanned: (codes: Barcode[]) => void;
}

const CODE_TYPES: TargetBarcodeFormat[] = [
  'ean-13',
  'ean-8',
  'upc-a',
  'upc-e',
  'code-128',
  'code-39',
  'code-93',
  'qr-code',
];

export function CameraView({isActive, torch = false, onCodeScanned}: CameraViewProps) {
  const device = useCameraDevice('back');
  const {hasPermission, canRequestPermission, requestPermission} = useCameraPermission();
  const [cameraError, setCameraError] = useState<string | null>(null);

  useEffect(() => {
    if (!hasPermission && canRequestPermission && !cameraError) {
      requestPermission().catch(() => {
        setCameraError('Could not request camera access. Please check your device settings.');
      });
    }
  }, [hasPermission, canRequestPermission, requestPermission, cameraError]);

  const codeScanner = useBarcodeScannerOutput({
    barcodeFormats: CODE_TYPES,
    onBarcodeScanned: onCodeScanned,
    onError: error => setCameraError(error.message),
  });

  if (!hasPermission && !canRequestPermission) {
    return (
      <View style={styles.noCamera}>
        <Text style={styles.noCameraText}>Camera permission is required</Text>
        <Text style={styles.noCameraSubtext}>
          Please enable camera access in your device settings.
        </Text>
        <Button
          title="Open Settings"
          onPress={() => Linking.openSettings()}
          style={styles.settingsBtn}
        />
      </View>
    );
  }

  if (cameraError) {
    return (
      <View style={styles.noCamera}>
        <Text accessibilityRole="alert" style={styles.noCameraText}>{cameraError}</Text>
        <Button title="Try again" onPress={() => setCameraError(null)} style={styles.settingsBtn} />
      </View>
    );
  }

  if (!hasPermission) {
    return (
      <View style={styles.noCamera}>
        <Text style={styles.noCameraText}>Requesting camera access...</Text>
      </View>
    );
  }

  if (!device) {
    return (
      <View style={styles.noCamera}>
        <Text style={styles.noCameraText}>No camera device available</Text>
      </View>
    );
  }

  return (
    <Camera
      style={StyleSheet.absoluteFill}
      device={device}
      isActive={isActive}
      torchMode={torch && device.hasTorch ? 'on' : 'off'}
      outputs={[codeScanner]}
      onError={error => setCameraError(error.message)}
    />
  );
}

const styles = StyleSheet.create({
  noCamera: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    padding: 24,
  },
  noCameraText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
  },
  noCameraSubtext: {
    color: '#aaa',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
  },
  settingsBtn: {
    marginTop: 16,
  },
});
