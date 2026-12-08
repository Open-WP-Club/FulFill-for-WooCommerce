import {create} from 'zustand';
import {persist, createJSONStorage} from 'zustand/middleware';
import {zustandMMKVStorage} from '../utils/storage';
import {resetApiClient} from '../api/client';

interface AuthState {
  siteUrl: string;
  consumerKey: string;
  consumerSecret: string;
  isAuthenticated: boolean;

  login: (siteUrl: string, consumerKey: string, consumerSecret: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    set => ({
      siteUrl: '',
      consumerKey: '',
      consumerSecret: '',
      isAuthenticated: false,

      login: (siteUrl, consumerKey, consumerSecret) => {
        resetApiClient();
        set({siteUrl, consumerKey, consumerSecret, isAuthenticated: true});
      },

      logout: () => {
        resetApiClient();
        set({
          siteUrl: '',
          consumerKey: '',
          consumerSecret: '',
          isAuthenticated: false,
        });
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => zustandMMKVStorage),
    },
  ),
);
