import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const applyTheme = (theme) => {
  document.documentElement.classList.toggle('dark', theme === 'dark');
};

const systemPrefersDark = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;

export const useThemeStore = create(
  persist(
    (set, get) => ({
      theme: systemPrefersDark() ? 'dark' : 'light',
      toggleTheme: () => {
        const next = get().theme === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        set({ theme: next });
      },
    }),
    {
      name: 'vf-theme', // same key the inline script in index.html reads
      onRehydrateStorage: () => (state) => state && applyTheme(state.theme),
    }
  )
);
