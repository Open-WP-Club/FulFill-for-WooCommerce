import {useEffect} from 'react';
import {useSyncStore} from '../stores/syncStore';
import {useNetworkStatus} from './useNetworkStatus';
import {useSettingsStore} from '../stores/settingsStore';

export function useSync() {
  const {isConnected} = useNetworkStatus();
  const autoSyncEnabled = useSettingsStore(s => s.autoSyncEnabled);
  const queue = useSyncStore(s => s.queue);
  const isSyncing = useSyncStore(s => s.isSyncing);
  const lastSyncAt = useSyncStore(s => s.lastSyncAt);
  const processQueue = useSyncStore(s => s.processQueue);

  useEffect(() => {
    if (autoSyncEnabled && isConnected && queue.length > 0 && !isSyncing) {
      processQueue();
    }
  }, [autoSyncEnabled, isConnected, queue.length, isSyncing, processQueue]);

  return {
    pendingCount: queue.length,
    isSyncing,
    lastSyncAt,
    isConnected,
  };
}
