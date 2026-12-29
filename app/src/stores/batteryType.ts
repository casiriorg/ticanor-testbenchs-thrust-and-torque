// The battery chemistry and cell count picked on the Monitor screen's voltage card, used
// there to estimate charge level. Shared here (persisted, like `SetupForm`'s own
// `lastSetup()`) so a recording's setup dialog can default its "battery" fields to
// whatever the operator already picked on the card, instead of the two drifting apart.
// Editing either one updates this value; see `SetupForm.tsx`'s battery fieldset.
// `cells` is `null` until set explicitly (by either side): the card then falls back to
// guessing the cell count from voltage, a guess that is wrong often enough near a pack's
// empty voltage (it can land on the wrong series count entirely) to need an explicit,
// user-confirmed value instead of trusting it alone.

import { create } from "zustand";

const CHEMISTRY_KEY = "thrustbench.batteryChemistry";
const CELLS_KEY = "thrustbench.batteryCells";

function loadChemistry(): string {
  try {
    return window.localStorage.getItem(CHEMISTRY_KEY) || "LiPo";
  } catch {
    return "LiPo";
  }
}

function loadCells(): number | null {
  try {
    const raw = window.localStorage.getItem(CELLS_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

interface BatteryTypeState {
  chemistry: string;
  cells: number | null;
  setChemistry: (chemistry: string) => void;
  setCells: (cells: number | null) => void;
}

export const useBatteryType = create<BatteryTypeState>((set) => ({
  chemistry: loadChemistry(),
  cells: loadCells(),
  setChemistry: (chemistry) => {
    try {
      window.localStorage.setItem(CHEMISTRY_KEY, chemistry);
    } catch {
      // Unavailable or corrupt storage only costs the convenience.
    }
    set({ chemistry });
  },
  setCells: (cells) => {
    try {
      if (cells === null) window.localStorage.removeItem(CELLS_KEY);
      else window.localStorage.setItem(CELLS_KEY, String(cells));
    } catch {
      // Unavailable or corrupt storage only costs the convenience.
    }
    set({ cells });
  },
}));
