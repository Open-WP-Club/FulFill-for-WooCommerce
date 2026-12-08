import {create} from 'zustand';
import {persist, createJSONStorage} from 'zustand/middleware';
import {v4 as uuidv4} from 'uuid';
import {mmkv, storeStorageKey, zustandMMKVStorage} from '../utils/storage';
import type {QueuedMutation, MutationType} from '../types/sync';
import {updateOrderStatus} from '../api/orders';
import {addOrderNote} from '../api/notes';
import {updateProductStock} from '../api/inventory';
import type {WcOrderStatus} from '../types/order';
import {useAuthStore} from './authStore';

let syncGeneration = 0;

interface SyncStoreState {
  queue: QueuedMutation[];
  isSyncing: boolean;
  lastSyncAt: string | null;

  enqueue: (type: MutationType, payload: Record<string, unknown>, siteUrl?: string) => void;
  dequeue: (id: string) => void;
  processQueue: () => Promise<void>;
  clearQueue: () => void;
  retryFailed: () => Promise<void>;
  importLegacyQueue: () => number;
}

export const useSyncStore = create<SyncStoreState>()(
  persist(
    (set, get) => ({
      queue: [],
      isSyncing: false,
      lastSyncAt: null,

      enqueue: (type, payload, siteUrl) => {
        const session = useAuthStore.getState();
        const owner = (siteUrl ?? session.siteUrl).replace(/\/+$/, '');
        if (!owner || (!session.isAuthenticated && !siteUrl)) {
          throw new Error('Connect to a store before queuing changes.');
        }
        const mutation: QueuedMutation = {
          id: uuidv4(),
          type,
          payload,
          createdAt: new Date().toISOString(),
          retryCount: 0,
          maxRetries: 5,
        };
        if (session.isAuthenticated && owner === session.siteUrl.replace(/\/+$/, '')) {
          set(state => ({queue: [...state.queue, mutation]}));
        } else {
          const name = storeStorageKey('sync-storage', owner);
          const queue = readSavedQueue(mmkv.getString(name));
          mmkv.set(name, JSON.stringify({state: {queue: [...queue, mutation]}, version: 0}));
        }
      },

      dequeue: (id: string) => {
        set(state => ({queue: state.queue.filter(m => m.id !== id)}));
      },

      processQueue: async () => {
        const {queue, isSyncing} = get();
        const session = useAuthStore.getState();
        if (!session.isAuthenticated || isSyncing || queue.length === 0 || queue[0].retryCount >= queue[0].maxRetries) {
          return;
        }
        const generation = ++syncGeneration;
        set({isSyncing: true});
        try {
          for (const mutation of queue) {
            if (session !== useAuthStore.getState() || generation !== syncGeneration || mutation.retryCount >= mutation.maxRetries) {
              break;
            }
            if (!get().queue.some(item => item.id === mutation.id)) {
              continue;
            }
            try {
              await executeMutation(mutation);
            } catch (error) {
              if (session !== useAuthStore.getState() || generation !== syncGeneration) {
                break;
              }
              const lastError = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
                ? error.message : 'Sync failed. Please try again.';
              set(state => ({queue: state.queue.map(item => item.id === mutation.id
                ? {...item, retryCount: item.retryCount + 1, lastError} : item)}));
              break;
            }
            if (session !== useAuthStore.getState() || generation !== syncGeneration) {
              break;
            }
            set(state => ({
              queue: state.queue.filter(item => item.id !== mutation.id),
              lastSyncAt: new Date().toISOString(),
            }));
          }
        } finally {
          if (session === useAuthStore.getState() && generation === syncGeneration) {
            set({isSyncing: false});
          }
        }
      },

      retryFailed: async () => {
        if (get().isSyncing) {
          return;
        }
        set(state => ({queue: state.queue.map(item => item.retryCount >= item.maxRetries
          ? {...item, retryCount: 0, lastError: undefined} : item)}));
        await get().processQueue();
      },

      importLegacyQueue: () => {
        if (!useAuthStore.getState().isAuthenticated) {
          throw new Error('Connect to the original store before importing changes.');
        }
        const saved = mmkv.getString('sync-storage');
        if (!saved) {
          return 0;
        }
        const imported = readSavedQueue(saved);
        const existingIds = new Set(get().queue.map(item => item.id));
        const restored = imported.filter(item => !existingIds.has(item.id)).map(item => ({
          ...item,
          retryCount: item.maxRetries,
          lastError: 'Imported from an older version. Use Retry failed changes to send it.',
        }));
        set(state => ({queue: [...state.queue, ...restored]}));
        mmkv.remove('sync-storage');
        return restored.length;
      },

      clearQueue: () => {
        syncGeneration++;
        set({queue: [], isSyncing: false});
      },
    }),
    {
      name: 'sync-storage',
      storage: createJSONStorage(() => zustandMMKVStorage),
      partialize: state => ({queue: state.queue}),
    },
  ),
);

function readSavedQueue(saved: string | undefined): QueuedMutation[] {
  if (!saved) {
    return [];
  }
  const data = JSON.parse(saved);
  if (!Array.isArray(data?.state?.queue) || !data.state.queue.every(isQueuedMutation)) {
    throw new Error('The saved queue could not be read. Its original data has been kept.');
  }
  return data.state.queue;
}

function isQueuedMutation(value: unknown): value is QueuedMutation {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const item = value as Partial<QueuedMutation>;
  const valid = typeof item.id === 'string'
    && typeof item.createdAt === 'string'
    && ['UPDATE_ORDER_STATUS', 'ADD_ORDER_NOTE', 'UPDATE_TRACKING', 'UPDATE_STOCK'].includes(item.type ?? '')
    && !!item.payload && typeof item.payload === 'object' && !Array.isArray(item.payload)
    && Number.isInteger(item.retryCount) && Number.isInteger(item.maxRetries)
    && (item.retryCount ?? -1) >= 0 && (item.maxRetries ?? 0) > 0;
  if (!valid || !item.payload) {
    return false;
  }
  const payload = item.payload;
  const orderIdValid = typeof payload.orderId === 'number' && Number.isInteger(payload.orderId) && payload.orderId > 0;
  switch (item.type) {
    case 'UPDATE_ORDER_STATUS':
      return orderIdValid && typeof payload.status === 'string';
    case 'ADD_ORDER_NOTE':
      return orderIdValid && typeof payload.note === 'string'
        && (payload.customerNote === undefined || typeof payload.customerNote === 'boolean');
    case 'UPDATE_TRACKING':
      return orderIdValid && typeof payload.trackingNumber === 'string';
    case 'UPDATE_STOCK':
      return typeof payload.productId === 'number' && Number.isInteger(payload.productId) && payload.productId > 0
        && typeof payload.quantity === 'number' && Number.isFinite(payload.quantity);
    default:
      return false;
  }
}

async function executeMutation(mutation: QueuedMutation): Promise<void> {
  switch (mutation.type) {
    case 'UPDATE_ORDER_STATUS':
      await updateOrderStatus(
        mutation.payload.orderId as number,
        mutation.payload.status as WcOrderStatus,
      );
      break;
    case 'ADD_ORDER_NOTE':
      await addOrderNote(
        mutation.payload.orderId as number,
        mutation.payload.note as string,
        (mutation.payload.customerNote as boolean) ?? false,
      );
      break;
    case 'UPDATE_TRACKING':
      // Tracking updates require a WC plugin — enqueue as note for now
      await addOrderNote(
        mutation.payload.orderId as number,
        `Tracking: ${mutation.payload.trackingNumber as string}`,
        false,
      );
      break;
    case 'UPDATE_STOCK':
      await updateProductStock(
        mutation.payload.productId as number,
        mutation.payload.quantity as number,
      );
      break;
    default:
      throw new Error('Unsupported queued change.');
  }
}
