import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// Interface state. Only the sidebar's collapsed/expanded choice is remembered
// between visits; the mobile drawer always starts closed.
export const useUiStore = create(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      mobileNavOpen: false,
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setMobileNav: (open) => set({ mobileNavOpen: open }),
    }),
    {
      name: 'vf-ui',
      partialize: (state) => ({ sidebarCollapsed: state.sidebarCollapsed }),
    }
  )
);
