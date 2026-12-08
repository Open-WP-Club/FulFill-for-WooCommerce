jest.mock('../../src/stores/syncStore', () => ({useSyncStore: jest.fn()}));
jest.mock('../../src/stores/settingsStore', () => ({useSettingsStore: jest.fn()}));
jest.mock('../../src/hooks/useNetworkStatus', () => ({useNetworkStatus: jest.fn()}));

import {renderHook} from '@testing-library/react-native';
import {useSync} from '../../src/hooks/useSync';
import {useSyncStore} from '../../src/stores/syncStore';
import {useSettingsStore} from '../../src/stores/settingsStore';
import {useNetworkStatus} from '../../src/hooks/useNetworkStatus';

describe('useSync', () => {
  const processQueue = jest.fn().mockResolvedValue(undefined);
  let state: {queue: {id: string; retryCount: number; maxRetries: number}[]; isSyncing: boolean; lastSyncAt: null; processQueue: typeof processQueue};
  let autoSyncEnabled: boolean;

  beforeEach(() => {
    jest.clearAllMocks();
    state = {queue: [{id: 'pending', retryCount: 0, maxRetries: 5}], isSyncing: false, lastSyncAt: null, processQueue};
    autoSyncEnabled = true;
    (useSyncStore as unknown as jest.Mock).mockImplementation(selector => selector(state));
    (useSettingsStore as unknown as jest.Mock).mockImplementation(selector => selector({autoSyncEnabled}));
    (useNetworkStatus as jest.Mock).mockReturnValue({isConnected: true});
  });

  it('leaves pending changes alone when auto sync is disabled and syncs when enabled', async () => {
    autoSyncEnabled = false;
    const {result, rerender} = await renderHook(() => useSync());
    expect(result.current.pendingCount).toBe(1);
    expect(processQueue).not.toHaveBeenCalled();

    autoSyncEnabled = true;
    await rerender();
    expect(processQueue).toHaveBeenCalledTimes(1);
  });

  it('does not sync while offline', async () => {
    (useNetworkStatus as jest.Mock).mockReturnValue({isConnected: false});
    await renderHook(() => useSync());
    expect(processQueue).not.toHaveBeenCalled();
  });

  it('does not start a second sync while one is running', async () => {
    state.isSyncing = true;
    await renderHook(() => useSync());
    expect(processQueue).not.toHaveBeenCalled();
  });

  it('does not sync an empty queue', async () => {
    state.queue = [];
    await renderHook(() => useSync());
    expect(processQueue).not.toHaveBeenCalled();
  });

  it('does not automatically retry exhausted changes', async () => {
    state.queue[0].retryCount = 5;
    const {result} = await renderHook(() => useSync());
    expect(result.current.failedChanges).toHaveLength(1);
    expect(result.current.canSync).toBe(false);
    expect(processQueue).not.toHaveBeenCalled();
  });

  it('waits before retrying a failed attempt and cancels that retry on unmount', async () => {
    jest.useFakeTimers();
    try {
      state.queue[0].retryCount = 1;
      const {unmount} = await renderHook(() => useSync());
      expect(processQueue).not.toHaveBeenCalled();
      await unmount();
      jest.advanceTimersByTime(5000);
      expect(processQueue).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

});
