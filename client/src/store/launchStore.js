import { create } from 'zustand';

// The "opening your workspace" transition.
//   mode "click": the person pressed Open app. The curtain grows from the button,
//                 the app is preloaded behind it, then we navigate and lift the curtain.
//   mode "cover": they just logged in. The app is already loading, so the curtain
//                 starts fully closed and simply lifts when ready.
export const useLaunchStore = create((set) => ({
  running: false,
  mode: 'click',
  target: '/app',
  origin: { x: 0, y: 0 },
  start: (target, origin) => set((state) => (state.running ? state : { running: true, mode: 'click', target, origin })),
  startCover: (target) => set((state) => (state.running ? state : { running: true, mode: 'cover', target, origin: { x: 0, y: 0 } })),
  finish: () => set({ running: false }),
}));
