// Which of the four top-level tabs is showing. Its own tiny store, separate from
// `benchStore` (device/session state) and not local `App.tsx` state, so a component
// nested under one view, such as the Monitor's profile panel, can switch tabs (e.g. to
// jump to Settings) without prop-drilling a callback down through every layer between.

import { create } from "zustand";

export type ViewName = "live" | "recordings" | "device" | "settings";

interface NavState {
  view: ViewName;
  setView: (view: ViewName) => void;
}

export const useNav = create<NavState>((set) => ({
  view: "live",
  setView: (view) => set({ view }),
}));
