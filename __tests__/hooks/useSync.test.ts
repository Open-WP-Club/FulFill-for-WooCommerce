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
  let state: {queue: {id: string}[]; isSyncing: boolean; lastSyncAt: null; processQueue: typeof processQueue};
  let autoSyncEnabled: boolean;

  beforeEach(() => {
    jest.clearAllMocks();
    state = {queue: [{id: 'pending'}], isSyncing: false, lastSyncAt: null, processQueue};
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
});
