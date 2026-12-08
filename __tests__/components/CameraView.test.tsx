jest.mock('react-native-vision-camera', () => ({
  Camera: jest.fn(() => null),
  useCameraDevice: jest.fn(),
  useCameraPermission: jest.fn(),
}));
jest.mock('react-native-vision-camera-barcode-scanner', () => ({
  useBarcodeScannerOutput: jest.fn(),
}));
jest.mock('../../src/theme/ThemeContext', () => ({
  useTheme: () => require('../../src/theme/colors').colors.light,
}));

import React from 'react';
import {render, act, fireEvent} from '@testing-library/react-native';
import {Camera, useCameraDevice, useCameraPermission} from 'react-native-vision-camera';
import {useBarcodeScannerOutput} from 'react-native-vision-camera-barcode-scanner';
import {CameraView} from '../../src/components/scanner/CameraView';

describe('CameraView with VisionCamera 5', () => {
  const output = {id: 'barcode-output'};
  const requestPermission = jest.fn().mockResolvedValue(true);

  beforeEach(() => {
    jest.clearAllMocks();
    (useCameraDevice as jest.Mock).mockReturnValue({id: 'back', hasTorch: true});
    (useCameraPermission as jest.Mock).mockReturnValue({
      hasPermission: true,
      canRequestPermission: false,
      requestPermission,
    });
    (useBarcodeScannerOutput as jest.Mock).mockReturnValue(output);
  });

  it('attaches the cross-platform barcode output and forwards scans', async () => {
    const onCodeScanned = jest.fn();
    await render(<CameraView isActive torch onCodeScanned={onCodeScanned} />);

    const options = (useBarcodeScannerOutput as jest.Mock).mock.calls[0][0];
    expect(options.barcodeFormats).toContain('qr-code');
    expect(options.barcodeFormats).toContain('upc-a');
    options.onBarcodeScanned([{rawValue: '012345678905'}]);
    expect(onCodeScanned).toHaveBeenCalledWith([{rawValue: '012345678905'}]);
    expect((Camera as jest.Mock).mock.calls[0][0]).toMatchObject({
      outputs: [output], isActive: true, torchMode: 'on',
    });
  });

  it('keeps the torch off when the device has no torch', async () => {
    (useCameraDevice as jest.Mock).mockReturnValue({id: 'back', hasTorch: false});
    await render(<CameraView isActive torch onCodeScanned={jest.fn()} />);
    expect((Camera as jest.Mock).mock.calls[0][0].torchMode).toBe('off');
  });

  it('recovers when permission is granted from device settings', async () => {
    (useCameraPermission as jest.Mock).mockReturnValue({
      hasPermission: false, canRequestPermission: false, requestPermission,
    });
    const screen = await render(<CameraView isActive onCodeScanned={jest.fn()} />);
    expect(screen.getByText('Camera permission is required')).toBeTruthy();
    expect(requestPermission).not.toHaveBeenCalled();

    (useCameraPermission as jest.Mock).mockReturnValue({
      hasPermission: true, canRequestPermission: false, requestPermission,
    });
    await screen.rerender(<CameraView isActive onCodeScanned={jest.fn()} />);
    expect(screen.queryByText('Camera permission is required')).toBeNull();
    expect(Camera).toHaveBeenCalled();
  });

  it('shows scanner errors and allows the camera to be retried', async () => {
    const screen = await render(<CameraView isActive onCodeScanned={jest.fn()} />);
    await act(async () => {
      (useBarcodeScannerOutput as jest.Mock).mock.calls[0][0].onError(new Error('Scanner unavailable'));
    });
    expect(screen.getByText('Scanner unavailable')).toBeTruthy();

    await fireEvent.press(screen.getByText('Try again'));
    expect(screen.queryByText('Scanner unavailable')).toBeNull();
  });

  it('can retry a failed permission request', async () => {
    requestPermission.mockRejectedValueOnce(new Error('Permission request failed'));
    (useCameraPermission as jest.Mock).mockReturnValue({
      hasPermission: false, canRequestPermission: true, requestPermission,
    });
    const screen = await render(<CameraView isActive onCodeScanned={jest.fn()} />);
    expect(screen.getByText(/Could not request camera access/)).toBeTruthy();

    await fireEvent.press(screen.getByText('Try again'));
    expect(requestPermission).toHaveBeenCalledTimes(2);
  });
});
