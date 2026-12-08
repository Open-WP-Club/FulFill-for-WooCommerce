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
  const failedChanges = queue.filter(item => item.retryCount >= item.maxRetries);
  const canSync = queue.length > 0 && queue[0].retryCount < queue[0].maxRetries;
  const retryCount = queue[0]?.retryCount ?? 0;

  useEffect(() => {
    if (autoSyncEnabled && isConnected && canSync && !isSyncing) {
      if (retryCount > 0) {
        const timer = setTimeout(() => processQueue(), 5000);
        return () => clearTimeout(timer);
      }
      processQueue();
    }
  }, [autoSyncEnabled, isConnected, queue.length, canSync, retryCount, isSyncing, processQueue]);

  return {
    pendingCount: queue.length,
    isSyncing,
    lastSyncAt,
    isConnected,
    failedChanges,
    canSync,
  };
}
