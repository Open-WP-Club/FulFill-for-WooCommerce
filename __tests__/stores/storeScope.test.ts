jest.mock('react-native-mmkv', () => {
  const values = new Map<string, string>();
  return {createMMKV: () => ({
    getString: (key: string) => values.get(key),
    set: (key: string, value: string) => values.set(key, value),
    remove: (key: string) => values.delete(key),
    contains: (key: string) => values.has(key),
    clearAll: () => values.clear(),
  })};
});
jest.mock('../../src/api/orders', () => ({updateOrderStatus: jest.fn()}));
jest.mock('../../src/api/notes', () => ({addOrderNote: jest.fn()}));
jest.mock('../../src/api/inventory', () => ({updateProductStock: jest.fn()}));

import {initializeStoreScope} from '../../src/stores/storeScope';
import {useAuthStore} from '../../src/stores/authStore';
import {useSyncStore} from '../../src/stores/syncStore';
import {useOrdersStore} from '../../src/stores/ordersStore';
import {useToteStore} from '../../src/stores/toteStore';
import {useScanHistoryStore} from '../../src/stores/scanHistoryStore';
import {useAnalyticsStore} from '../../src/stores/analyticsStore';
import {usePickingStore} from '../../src/stores/pickingStore';
import {mmkv} from '../../src/utils/storage';
import {updateOrderStatus} from '../../src/api/orders';
import type {WcOrder} from '../../src/types/order';

const login = (siteUrl: string) => useAuthStore.getState().login(siteUrl, 'ck_test', 'cs_test');
const order = {id: 1, number: 'A-1', line_items: [], status: 'processing'} as unknown as WcOrder;

describe('store isolation', () => {
  beforeAll(() => initializeStoreScope());
  beforeEach(() => {
    useAuthStore.getState().logout();
    mmkv.clearAll();
    jest.resetAllMocks();
  });

  it('separates shop data and restores it when reconnecting', () => {
    login('https://a.com');
    useOrdersStore.getState().setOrders([order], 1, 1, 1);
    useSyncStore.getState().enqueue('UPDATE_ORDER_STATUS', {orderId: 1, status: 'completed'});
    useToteStore.getState().assignTote(1, 'A-1', 'TOTE-A');
    useScanHistoryStore.getState().addEntry({barcode: 'A', productName: null, sku: null, found: false});
    useAnalyticsStore.getState().setPickerName('Picker A');
    usePickingStore.getState().startSession(order);

    login('https://b.com');
    expect(useOrdersStore.getState().orderedIds).toEqual([]);
    expect(useSyncStore.getState().queue).toEqual([]);
    expect(useToteStore.getState().assignments).toEqual({});
    expect(useScanHistoryStore.getState().entries).toEqual([]);
    expect(useAnalyticsStore.getState().pickerName).toBe('');
    expect(usePickingStore.getState().activeSession).toBeNull();
    useSyncStore.getState().enqueue('ADD_ORDER_NOTE', {orderId: 2, note: 'For B only'});

    useAuthStore.getState().logout();
    expect(useOrdersStore.getState().orderedIds).toEqual([]);
    expect(useSyncStore.getState().queue).toEqual([]);
    login('https://a.com/');
    expect(useOrdersStore.getState().orderedIds).toEqual([1]);
    expect(useSyncStore.getState().queue.map(item => item.payload.orderId)).toEqual([1]);
    expect(useToteStore.getState().assignments[1].toteBarcode).toBe('TOTE-A');
    expect(useScanHistoryStore.getState().entries[0].barcode).toBe('A');
    expect(useAnalyticsStore.getState().pickerName).toBe('Picker A');
    login('https://b.com');
    expect(useSyncStore.getState().queue[0].payload.note).toBe('For B only');
  });

  it('stops an old queue when the shop changes during an in-flight request', async () => {
    let complete!: (value: WcOrder) => void;
    (updateOrderStatus as jest.Mock).mockReturnValueOnce(new Promise<WcOrder>(resolve => {complete = resolve;}));
    login('https://a.com');
    useSyncStore.getState().enqueue('UPDATE_ORDER_STATUS', {orderId: 1, status: 'completed'});
    useSyncStore.getState().enqueue('UPDATE_ORDER_STATUS', {orderId: 2, status: 'completed'});
    const processing = useSyncStore.getState().processQueue();

    login('https://b.com');
    useSyncStore.getState().enqueue('UPDATE_ORDER_STATUS', {orderId: 99, status: 'on-hold'});
    complete(order);
    await processing;
    expect(updateOrderStatus).toHaveBeenCalledTimes(1);
    expect(useSyncStore.getState().queue[0].payload.orderId).toBe(99);

    login('https://a.com');
    expect(useSyncStore.getState().queue).toHaveLength(2);
    expect(useSyncStore.getState().queue[0].retryCount).toBe(5);
    await useSyncStore.getState().processQueue();
    expect(updateOrderStatus).toHaveBeenCalledTimes(1);
  });

  it('archives a late failed change for its original shop', () => {
    login('https://b.com');
    useSyncStore.getState().enqueue('ADD_ORDER_NOTE', {orderId: 4, note: 'For A'}, 'https://a.com');
    expect(useSyncStore.getState().queue).toEqual([]);
    login('https://a.com');
    expect(useSyncStore.getState().queue[0].payload.note).toBe('For A');
  });

  it('keeps ownerless legacy data archived and imports queued changes only when requested', async () => {
    const original = JSON.stringify({state: {queue: [{
      id: 'legacy', type: 'ADD_ORDER_NOTE', payload: {orderId: 7, note: 'Old draft', customerNote: false},
      createdAt: '2026-12-01T10:00:00Z', retryCount: 0, maxRetries: 5,
    }]}, version: 0});
    mmkv.set('sync-storage', original);
    mmkv.set('orders-storage', JSON.stringify({state: {orders: {1: order}, orderedIds: [1]}, version: 0}));
    login('https://a.com');
    expect(useSyncStore.getState().queue).toEqual([]);
    expect(useOrdersStore.getState().orderedIds).toEqual([]);
    expect(mmkv.getString('sync-storage')).toBe(original);
    expect(mmkv.contains('orders-storage')).toBe(true);

    expect(useSyncStore.getState().importLegacyQueue()).toBe(1);
    expect(mmkv.contains('sync-storage')).toBe(false);
    expect(useSyncStore.getState().queue[0]).toMatchObject({id: 'legacy', retryCount: 5});
    await useSyncStore.getState().processQueue();
    expect(updateOrderStatus).not.toHaveBeenCalled();
  });

  it('keeps corrupt legacy data intact if import fails', () => {
    login('https://a.com');
    const original = JSON.stringify({state: {queue: [{id: 'invalid'}]}});
    mmkv.set('sync-storage', original);
    expect(() => useSyncStore.getState().importLegacyQueue()).toThrow();
    expect(mmkv.getString('sync-storage')).toBe(original);
    expect(useSyncStore.getState().queue).toEqual([]);
  });
});
