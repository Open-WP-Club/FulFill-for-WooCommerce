import type {Mutate, StoreApi} from 'zustand';
import {storeStorageKey} from '../utils/storage';
import {useAuthStore} from './authStore';
import {useOrdersStore} from './ordersStore';
import {useSyncStore} from './syncStore';
import {useToteStore} from './toteStore';
import {useScanHistoryStore} from './scanHistoryStore';
import {useAnalyticsStore} from './analyticsStore';
import {usePickingStore} from './pickingStore';

let initialized = false;

function switchStore<T, P>(
  store: Mutate<StoreApi<T>, [['zustand/persist', P]]>,
  name: string,
  scope: string,
) {
  const scopedName = storeStorageKey(name, scope);

  const storage = store.persist.getOptions().storage!;
  // Reset memory without overwriting either shop's saved data.
  store.persist.setOptions({storage: {...storage, setItem: () => {}}});
  store.setState(store.getInitialState(), true);
  store.persist.setOptions({name: scopedName, storage});
  void store.persist.rehydrate();
}

function switchScope() {
  if (useSyncStore.getState().isSyncing) {
    useSyncStore.setState(state => ({queue: state.queue.map((item, index) => index === 0
      ? {...item, retryCount: item.maxRetries, lastError: 'The store changed during sync. Verify the result in WooCommerce before retrying.'}
      : item)}));
  }
  const {siteUrl, isAuthenticated} = useAuthStore.getState();
  const scope = isAuthenticated ? siteUrl.replace(/\/+$/, '') : '';
  switchStore(useSyncStore, 'sync-storage', scope);
  switchStore(useOrdersStore, 'orders-storage', scope);
  switchStore(useToteStore, 'tote-storage', scope);
  switchStore(useScanHistoryStore, 'scan-history-storage', scope);
  switchStore(useAnalyticsStore, 'analytics-storage', scope);
  usePickingStore.setState(usePickingStore.getInitialState(), true);
}

export function initializeStoreScope() {
  if (initialized) {
    return;
  }
  initialized = true;
  switchScope();
  useAuthStore.subscribe(switchScope);
}
