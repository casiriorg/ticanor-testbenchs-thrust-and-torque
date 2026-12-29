// Application state shared by every view. Fed by backend events; views read
// it with selectors and act through `api`.

import { create } from "zustand";

import i18n from "../i18n";
import { api, errorMessage } from "../services/backend";
import type { Alarm, AppSettings, BenchSnapshot, CalPoint, Reference } from "../services/types";
import { liveBuffer } from "./liveBuffer";

/** How often the window tells the core it is alive (dead-man check). */
const UI_HEARTBEAT_MS = 300;

/**
 * In-progress (not yet applied) calibration capture, kept in `localStorage` rather than
 * component state in the Device view's Calibration component: `useState` there would be wiped
 * by switching tabs (the component unmounts) and, on Windows, by the computer sleeping (the
 * webview's GPU context is lost on resume often enough that it reloads the page). The
 * already-applied scale/offset is safe either way, since that is written to the device's
 * EEPROM; this is only the not-yet-confirmed points table.
 */
export interface CalibrationDraft {
  channelId: number;
  mass: number | null;
  points: CalPoint[];
}

const CAL_DRAFT_KEY = "tb-calibration-draft";

function readCalibrationDraft(): CalibrationDraft | null {
  try {
    const raw = localStorage.getItem(CAL_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as CalibrationDraft) : null;
  } catch {
    return null;
  }
}

function writeCalibrationDraft(draft: CalibrationDraft | null) {
  try {
    if (draft) localStorage.setItem(CAL_DRAFT_KEY, JSON.stringify(draft));
    else localStorage.removeItem(CAL_DRAFT_KEY);
  } catch {
    // Private browsing or a blocked store: the draft just won't survive a restart.
  }
}

/**
 * Guards `init()` against React StrictMode's deliberate double-invoke of
 * effects in development: the `ready` flag in the store is only set once
 * `init()`'s first `await` resolves, so a second call arriving before then
 * would see `ready` still false and run the whole body again, registering a
 * second `onCloseRequested` listener, a second heartbeat interval and a
 * second event subscription. This flag is set synchronously, before any
 * `await`, so the second call bails out immediately instead.
 */
let initStarted = false;

interface BenchStore {
  ready: boolean;
  snapshot: BenchSnapshot | null;
  settings: AppSettings | null;
  reference: Reference | null;
  /** Alarms not yet dismissed by the operator. */
  activeAlarms: Alarm[];
  /** Last failed action, shown as a banner until dismissed. */
  error: string | null;
  /** In-progress calibration capture; survives tab switches and a webview reload. */
  calibrationDraft: CalibrationDraft | null;

  init(): Promise<void>;
  dismissAlarm(id: number): void;
  setError(message: string | null): void;
  /** Runs a backend action and surfaces its failure in the banner. */
  run<T>(action: () => Promise<T>): Promise<T | undefined>;
  saveSettings(next: AppSettings): Promise<boolean>;
  setCalibrationDraft(next: CalibrationDraft | null): void;
}

export const useBench = create<BenchStore>((set, get) => ({
  ready: false,
  snapshot: null,
  settings: null,
  reference: null,
  activeAlarms: [],
  error: null,
  calibrationDraft: readCalibrationDraft(),

  async init() {
    if (initStarted) return;
    initStarted = true;
    const [settings, reference, snapshot] = await Promise.all([api.getSettings(), api.getReference(), api.getSnapshot()]);
    await i18n.changeLanguage(settings.language);
    set({ settings, reference, snapshot, ready: true });

    await api.onEvent((event) => {
      if (event.type === "samples") {
        liveBuffer.push(event.payload);
      } else if (event.type === "snapshot") {
        const previous = get().snapshot?.connection.state;
        // A new connection starts a new time base.
        if (event.payload.connection.state === "connected" && previous !== "connected") liveBuffer.clear();
        set({ snapshot: event.payload });
      } else {
        set((s) => ({ activeAlarms: [...s.activeAlarms.filter((a) => a.id !== event.payload.id), event.payload].slice(-6) }));
      }
    });

    window.setInterval(() => void api.uiAlive().catch(() => undefined), UI_HEARTBEAT_MS);

    await api.onCloseRequested(async () => {
      try {
        const s = get().snapshot;
        const armed = s?.actuator === "armed";
        const recording = !!s?.recording;
        if (!armed && !recording) return true;
        // Closing is still safe (the core stops the motor and finishes the file), but an
        // accidental close should not end a test. Which of the two is actually true
        // decides the wording: armed and recording are independent (e.g. a PWM profile
        // can be armed with no recording running), so a message naming both unconditionally
        // would claim a recording exists, and get saved on close, when there is none.
        const key = armed && recording ? "confirm.closeWhileActive" : armed ? "confirm.closeWhileArmed" : "confirm.closeWhileRecording";
        return await api.confirm(i18n.t(key));
      } catch (e) {
        // An unexpected error here must never leave the window stuck open
        // with no way to close it.
        console.error("close guard failed, closing anyway:", e);
        return true;
      }
    });
  },

  dismissAlarm: (id) => set((s) => ({ activeAlarms: s.activeAlarms.filter((a) => a.id !== id) })),
  setError: (error) => set({ error }),
  setCalibrationDraft(next) {
    writeCalibrationDraft(next);
    set({ calibrationDraft: next });
  },

  async run(action) {
    try {
      const result = await action();
      set({ error: null });
      return result;
    } catch (e) {
      set({ error: errorMessage(e) });
      return undefined;
    }
  },

  async saveSettings(next) {
    try {
      await api.updateSettings(next);
      if (next.language !== get().settings?.language) await i18n.changeLanguage(next.language);
      set({ settings: next, error: null });
      return true;
    } catch (e) {
      set({ error: errorMessage(e) });
      return false;
    }
  },
}));
