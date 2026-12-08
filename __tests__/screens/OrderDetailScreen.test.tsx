jest.mock('../../src/hooks/useOrderDetail', () => ({useOrderDetail: jest.fn()}));
jest.mock('../../src/theme/ThemeContext', () => ({
  useTheme: () => require('../../src/theme/colors').colors.light,
}));
jest.mock('../../src/components/common/OfflineBanner', () => ({OfflineBanner: () => null}));
jest.mock('../../src/components/orders/StatusBadge', () => ({StatusBadge: () => null}));
jest.mock('../../src/components/orders/OrderLineItem', () => ({OrderLineItem: () => null}));
jest.mock('../../src/utils/feedback', () => ({playStatusFeedback: jest.fn()}));
jest.mock('../../src/utils/clipboard', () => ({copyToClipboard: jest.fn()}));

import React from 'react';
import {Alert} from 'react-native';
import {render, fireEvent} from '@testing-library/react-native';
import {OrderDetailScreen} from '../../src/screens/orders/OrderDetailScreen';
import {useOrderDetail} from '../../src/hooks/useOrderDetail';

describe('OrderDetailScreen', () => {
  const refresh = jest.fn();
  const addNote = jest.fn().mockResolvedValue(undefined);
  const props = {
    route: {params: {orderId: 42}}, navigation: {navigate: jest.fn()},
  } as React.ComponentProps<typeof OrderDetailScreen>;
  const order = {
    id: 42, number: '42', status: 'processing', date_created: '2026-12-08T10:00:00',
    total: '10', currency: 'EUR', line_items: [],
    billing: {first_name: 'Test', last_name: 'Customer'},
    shipping: {first_name: 'Test', last_name: 'Customer'},
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useOrderDetail as jest.Mock).mockReturnValue({
      order, notes: [], isLoading: false, error: null, refresh, addNote, changeStatus: jest.fn(),
    });
  });

  it('shows the error and retry action when no order is cached', async () => {
    (useOrderDetail as jest.Mock).mockReturnValue({
      order: undefined, notes: [], isLoading: false, error: 'Network request failed', refresh, addNote,
    });
    const screen = await render(<OrderDetailScreen {...props} />);
    expect(screen.getByText('Network request failed')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('keeps a cached order visible alongside the load error', async () => {
    (useOrderDetail as jest.Mock).mockReturnValue({
      order, notes: [], isLoading: false, error: 'Network request failed', refresh, addNote,
    });
    const screen = await render(<OrderDetailScreen {...props} />);
    expect(screen.getByText('Order #42')).toBeTruthy();
    expect(screen.getByText('Network request failed')).toBeTruthy();
  });

  it.each([false, true])('saves a note with customer-facing visibility set to %s', async customerNote => {
    const screen = await render(<OrderDetailScreen {...props} />);
    await fireEvent.press(screen.getByText('+ Add Note'));
    expect(screen.getByLabelText('Customer-facing note').props.value).toBe(false);
    await fireEvent.changeText(screen.getByLabelText('Note text'), '  Ready to ship  ');
    if (customerNote) {
      await fireEvent(screen.getByLabelText('Customer-facing note'), 'valueChange', true);
    }
    await fireEvent.press(screen.getByText('Save'));
    expect(addNote).toHaveBeenCalledWith('Ready to ship', customerNote);

    await fireEvent.press(screen.getByText('+ Add Note'));
    expect(screen.getByLabelText('Customer-facing note').props.value).toBe(false);
  });

  it('preserves the note draft when saving fails', async () => {
    addNote.mockRejectedValueOnce(new Error('Storage unavailable'));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    try {
      const screen = await render(<OrderDetailScreen {...props} />);
      await fireEvent.press(screen.getByText('+ Add Note'));
      await fireEvent.changeText(screen.getByLabelText('Note text'), 'Keep this draft');
      await fireEvent.press(screen.getByText('Save'));
      expect(screen.getByLabelText('Note text').props.value).toBe('Keep this draft');
      expect(alert).toHaveBeenCalledWith('Could not save note', expect.any(String));
    } finally {
      alert.mockRestore();
    }
  });
});
