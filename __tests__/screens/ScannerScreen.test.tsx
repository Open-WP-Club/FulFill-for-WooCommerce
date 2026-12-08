jest.mock('@react-native-vector-icons/material-icons', () => 'Icon');
jest.mock('../../src/theme/ThemeContext', () => ({
  useTheme: () => require('../../src/theme/colors').colors.light,
}));
jest.mock('../../src/components/scanner/CameraView', () => ({CameraView: () => null}));
jest.mock('../../src/components/scanner/ScanGuide', () => ({ScanGuide: () => null}));
jest.mock('../../src/components/picking/StockIndicator', () => ({
  StockIndicator: ({stockQuantity}: {stockQuantity: number | null}) =>
    require('react').createElement(require('react-native').Text, null, `Stock: ${stockQuantity}`),
}));
jest.mock('../../src/hooks/useBarcodeScanner', () => ({
  useBarcodeScanner: () => ({isActive: false, handleCodeScanned: jest.fn(), resetScanner: jest.fn()}),
}));
jest.mock('../../src/api/products', () => ({fetchProductBySku: jest.fn(), fetchProduct: jest.fn()}));
jest.mock('../../src/utils/feedback', () => ({playSuccessFeedback: jest.fn(), playErrorFeedback: jest.fn()}));
jest.mock('../../src/utils/clipboard', () => ({copyToClipboard: jest.fn()}));
jest.mock('../../src/utils/exportCsv', () => ({exportScanHistory: jest.fn()}));
jest.mock('../../src/stores/scanHistoryStore', () => ({useScanHistoryStore: jest.fn()}));
jest.mock('../../src/stores/authStore', () => {
  const session = {siteUrl: 'https://store.com', isAuthenticated: true};
  return {useAuthStore: {getState: () => session}};
});

import React from 'react';
import {Alert} from 'react-native';
import {render, fireEvent} from '@testing-library/react-native';
import {ScannerScreen} from '../../src/screens/scanner/ScannerScreen';
import {fetchProductBySku, fetchProduct} from '../../src/api/products';
import {useScanHistoryStore} from '../../src/stores/scanHistoryStore';

describe('ScannerScreen', () => {
  const addEntry = jest.fn();
  const clearHistory = jest.fn();
  const product = {
    id: 12, name: 'Widget', sku: 'SKU-123', price: '10',
    stock_quantity: 5, stock_status: 'instock',
    images: [{src: 'https://example.com/product.jpg', alt: 'Product photo'}],
  };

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

  it('shows the product photo and refreshes stock without adding a scan', async () => {
    (fetchProductBySku as jest.Mock).mockResolvedValue(product);
    (fetchProduct as jest.Mock).mockResolvedValue({...product, stock_quantity: 9});
    const screen = await render(<ScannerScreen />);
    await fireEvent.changeText(screen.getByLabelText('SKU or barcode'), 'SKU-123');
    await fireEvent.press(screen.getByText('Search'));

    expect(screen.getByLabelText('Product photo').props.source.uri).toBe(product.images[0].src);
    expect(screen.getByText('Stock: 5')).toBeTruthy();

    await fireEvent.press(screen.getByText('Refresh stock'));
    expect(fetchProduct).toHaveBeenCalledWith(12);
    expect(screen.getByText('Stock: 9')).toBeTruthy();
    expect(addEntry).toHaveBeenCalledTimes(1);
  });

  it('keeps the previous stock visible when refresh fails', async () => {
    (fetchProductBySku as jest.Mock).mockResolvedValue({...product, images: []});
    (fetchProduct as jest.Mock).mockRejectedValue(new Error('Offline'));
    const screen = await render(<ScannerScreen />);
    await fireEvent.changeText(screen.getByLabelText('SKU or barcode'), 'SKU-123');
    await fireEvent.press(screen.getByText('Search'));

    expect(screen.queryByLabelText('View product image')).toBeNull();
    await fireEvent.press(screen.getByText('Refresh stock'));
    expect(screen.getByText('Stock: 5')).toBeTruthy();
    expect(screen.getByText(/Could not refresh stock/)).toBeTruthy();
    expect(addEntry).toHaveBeenCalledTimes(1);
  });
});
