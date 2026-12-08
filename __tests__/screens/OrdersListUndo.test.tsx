jest.mock('react-native-mmkv', () => {
  const values = new Map<string, string>();
  return {createMMKV: () => ({
    getString: (key: string) => values.get(key),
    set: (key: string, value: string) => values.set(key, value),
    remove: (key: string) => values.delete(key),
  })};
});
jest.mock('@react-native-vector-icons/material-icons', () => 'Icon');
jest.mock('../../src/theme/ThemeContext', () => ({
  useTheme: () => require('../../src/theme/colors').colors.light,
}));
jest.mock('../../src/components/common/OfflineBanner', () => ({OfflineBanner: () => null}));
jest.mock('../../src/components/orders/FilterBar', () => ({FilterBar: () => null}));
jest.mock('../../src/components/orders/OrderCard', () => ({
  OrderCard: ({order, onToggleSelect}: {order: {id: number}; onToggleSelect: () => void}) => {
    const React = require('react');
    const {TouchableOpacity, Text} = require('react-native');
    return React.createElement(TouchableOpacity, {onPress: onToggleSelect},
      React.createElement(Text, null, `Select ${order.id}`));
  },
}));
jest.mock('../../src/hooks/useOrders', () => ({
  useOrders: () => {
    const state = require('../../src/stores/ordersStore').useOrdersStore();
    return {...state, orders: Object.values(state.orders), statusCounts: {}, refresh: jest.fn(), loadMore: jest.fn()};
  },
}));
jest.mock('../../src/hooks/useShakeUndo', () => ({useShakeUndo: jest.fn()}));
jest.mock('../../src/utils/feedback', () => ({playStatusFeedback: jest.fn()}));
jest.mock('../../src/api/orders', () => ({batchUpdateOrderStatus: jest.fn(), updateOrderStatus: jest.fn()}));
jest.mock('../../src/stores/syncStore', () => ({useSyncStore: jest.fn()}));
jest.mock('../../src/stores/authStore', () => {
  const session = {siteUrl: 'https://store.com', isAuthenticated: true};
  return {useAuthStore: {getState: () => session}};
});

import React from 'react';
import {Alert} from 'react-native';
import {render, fireEvent, act} from '@testing-library/react-native';
import {OrdersListScreen} from '../../src/screens/orders/OrdersListScreen';
import {useOrdersStore} from '../../src/stores/ordersStore';
import {useSyncStore} from '../../src/stores/syncStore';
import {useShakeUndo} from '../../src/hooks/useShakeUndo';
import {batchUpdateOrderStatus, updateOrderStatus} from '../../src/api/orders';
import type {WcOrder} from '../../src/types/order';

describe('batch status Undo', () => {
  const enqueue = jest.fn();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const props = {navigation: {navigate: jest.fn()}} as React.ComponentProps<typeof OrdersListScreen>;

  beforeEach(() => {
    jest.clearAllMocks();
    useOrdersStore.setState(useOrdersStore.getInitialState(), true);
    useOrdersStore.getState().setOrders([
      {id: 1, number: '1', status: 'processing'} as WcOrder,
      {id: 2, number: '2', status: 'on-hold'} as WcOrder,
    ], 1, 1, 2);
    (useSyncStore as unknown as jest.Mock).mockImplementation(selector => selector({enqueue}));
    (batchUpdateOrderStatus as jest.Mock).mockResolvedValue([]);
    (updateOrderStatus as jest.Mock).mockImplementation((id, status) => Promise.resolve({id, status}));
  });
  afterAll(() => alert.mockRestore());

  async function prepareUndo() {
    const screen = await render(<OrdersListScreen {...props} />);
    await fireEvent.press(screen.getByText('Select 1'));
    await fireEvent.press(screen.getByText('Select 2'));
    await fireEvent.press(screen.getByLabelText('Complete selected orders'));
    await act(async () => {
      await alert.mock.calls[0][2]?.find(button => button.text === 'Confirm')?.onPress?.();
    });
    const calls = (useShakeUndo as jest.Mock).mock.calls;
    expect(calls[calls.length - 1][0].enabled).toBe(true);
    return calls[calls.length - 1][0].onUndo;
  }

  it('restores each order to its own previous status', async () => {
    const undo = await prepareUndo();
    await act(async () => {await undo();});
    expect(updateOrderStatus).toHaveBeenCalledWith(1, 'processing');
    expect(updateOrderStatus).toHaveBeenCalledWith(2, 'on-hold');
    expect(useOrdersStore.getState().orders[1].status).toBe('processing');
    expect(useOrdersStore.getState().orders[2].status).toBe('on-hold');
  });

  it('queues an unsuccessful restoration for the original store', async () => {
    const undo = await prepareUndo();
    (updateOrderStatus as jest.Mock).mockRejectedValueOnce(new Error('Offline'));
    await act(async () => {await undo();});
    expect(enqueue).toHaveBeenCalledWith('UPDATE_ORDER_STATUS', {
      orderId: 1, status: 'processing',
    }, 'https://store.com');
    expect(useOrdersStore.getState().orders[2].status).toBe('on-hold');
  });
});
