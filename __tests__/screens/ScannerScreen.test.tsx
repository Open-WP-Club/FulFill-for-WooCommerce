jest.mock('@react-native-vector-icons/material-icons', () => 'Icon');
jest.mock('../../src/theme/ThemeContext', () => ({
  useTheme: () => require('../../src/theme/colors').colors.light,
}));
jest.mock('../../src/components/scanner/CameraView', () => ({CameraView: () => null}));
jest.mock('../../src/components/scanner/ScanGuide', () => ({ScanGuide: () => null}));
jest.mock('../../src/components/picking/StockIndicator', () => ({StockIndicator: () => null}));
jest.mock('../../src/hooks/useBarcodeScanner', () => ({
  useBarcodeScanner: () => ({isActive: false, handleCodeScanned: jest.fn(), resetScanner: jest.fn()}),
}));
jest.mock('../../src/api/products', () => ({fetchProductBySku: jest.fn()}));
jest.mock('../../src/utils/feedback', () => ({playSuccessFeedback: jest.fn(), playErrorFeedback: jest.fn()}));
jest.mock('../../src/utils/clipboard', () => ({copyToClipboard: jest.fn()}));
jest.mock('../../src/utils/exportCsv', () => ({exportScanHistory: jest.fn()}));
jest.mock('../../src/stores/scanHistoryStore', () => ({useScanHistoryStore: jest.fn()}));

import React from 'react';
import {Alert} from 'react-native';
import {render, fireEvent} from '@testing-library/react-native';
import {ScannerScreen} from '../../src/screens/scanner/ScannerScreen';
import {fetchProductBySku} from '../../src/api/products';
import {useScanHistoryStore} from '../../src/stores/scanHistoryStore';

describe('ScannerScreen', () => {
  const addEntry = jest.fn();
  const clearHistory = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useScanHistoryStore as unknown as jest.Mock).mockReturnValue({
      entries: [{barcode: 'ABC', productName: null, sku: null, found: false, scannedAt: '2026-12-08T10:00:00Z'}],
      addEntry,
      clearHistory,
    });
  });

  it('looks up a trimmed manual SKU and records a genuinely missing product', async () => {
    (fetchProductBySku as jest.Mock).mockResolvedValue(null);
    const screen = await render(<ScannerScreen />);

    await fireEvent.changeText(screen.getByLabelText('SKU or barcode'), '  SKU-123  ');
    await fireEvent.press(screen.getByText('Search'));

    expect(fetchProductBySku).toHaveBeenCalledWith('SKU-123');
    expect(screen.getByText('Product not found')).toBeTruthy();
    expect(addEntry).toHaveBeenCalledWith({barcode: 'SKU-123', productName: null, sku: null, found: false});
  });

  it('shows a lookup error without recording a missing product, and allows retry', async () => {
    (fetchProductBySku as jest.Mock).mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(null);
    const screen = await render(<ScannerScreen />);
    await fireEvent.changeText(screen.getByLabelText('SKU or barcode'), 'ABC');
    await fireEvent.press(screen.getByText('Search'));

    expect(screen.getByText(/Could not look up the product/)).toBeTruthy();
    expect(screen.queryByText('Product not found')).toBeNull();
    expect(addEntry).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Try again'));
    expect(fetchProductBySku).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Product not found')).toBeTruthy();
  });

  it('requires confirmation before clearing history', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    try {
      const screen = await render(<ScannerScreen />);
      await fireEvent.press(screen.getByLabelText('Toggle scan history'));
      await fireEvent.press(screen.getByText('Clear'));

      expect(clearHistory).not.toHaveBeenCalled();
      const buttons = alert.mock.calls[0][2];
      buttons?.find(button => button.text === 'Clear')?.onPress?.();
      expect(clearHistory).toHaveBeenCalledTimes(1);
    } finally {
      alert.mockRestore();
    }
  });
});
