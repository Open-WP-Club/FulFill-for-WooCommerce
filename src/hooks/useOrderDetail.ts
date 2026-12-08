import {useState, useCallback, useEffect} from 'react';
import {useOrdersStore} from '../stores/ordersStore';
import {fetchOrder, updateOrderStatus} from '../api/orders';
import {fetchOrderNotes, addOrderNote} from '../api/notes';
import {useSyncStore} from '../stores/syncStore';
import {useNetworkStatus} from './useNetworkStatus';
import type {WcOrder, WcOrderStatus, WcOrderNote} from '../types/order';
import {useAuthStore} from '../stores/authStore';

export function useOrderDetail(orderId: number) {
  const order = useOrdersStore(s => s.orders[orderId]);
  const updateOrderInStore = useOrdersStore(s => s.updateOrder);
  const enqueue = useSyncStore(s => s.enqueue);
  const {isConnected} = useNetworkStatus();

  const [notes, setNotes] = useState<WcOrderNote[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    const session = useAuthStore.getState();
    setIsLoading(true);
    try {
      const [freshOrder, orderNotes] = await Promise.all([
        fetchOrder(orderId),
        fetchOrderNotes(orderId),
      ]);
      if (session !== useAuthStore.getState()) {
        return;
      }
      updateOrderInStore(freshOrder);
      setNotes(orderNotes);
      setError(null);
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? (err as {message: string}).message
          : 'Failed to load order';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [orderId, updateOrderInStore]);

  const changeStatus = useCallback(
    async (status: WcOrderStatus) => {
      const session = useAuthStore.getState();
      if (!order) {
        return;
      }

      // Optimistic update
      const previousOrder = order;
      updateOrderInStore({...order, status});

      if (isConnected) {
        try {
          const updated = await updateOrderStatus(orderId, status);
          if (session === useAuthStore.getState()) {
            updateOrderInStore(updated);
          }
        } catch {
          if (session === useAuthStore.getState()) {
            updateOrderInStore(previousOrder);
          }
          enqueue('UPDATE_ORDER_STATUS', {orderId, status}, session.siteUrl);
        }
      } else {
        enqueue('UPDATE_ORDER_STATUS', {orderId, status});
      }
    },
    [order, orderId, isConnected, updateOrderInStore, enqueue],
  );

  const addNote = useCallback(
    async (noteText: string, customerNote: boolean = false) => {
      const session = useAuthStore.getState();
      if (isConnected) {
        try {
          const newNote = await addOrderNote(orderId, noteText, customerNote);
          setNotes(prev => [newNote, ...prev]);
        } catch {
          enqueue('ADD_ORDER_NOTE', {
            orderId,
            note: noteText,
            customerNote,
          }, session.siteUrl);
        }
      } else {
        enqueue('ADD_ORDER_NOTE', {orderId, note: noteText, customerNote});
      }
    },
    [orderId, isConnected, enqueue],
  );

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  return {
    order: order as WcOrder | undefined,
    notes,
    isLoading,
    error,
    refresh: loadOrder,
    changeStatus,
    addNote,
  };
}
