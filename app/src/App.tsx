import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import { AlarmStack } from "./components/AlarmStack";
import { DriverDialog } from "./components/DriverDialog";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { DeviceIcon, LiveIcon, RecordingsIcon, SettingsIcon, WarningIcon } from "./components/Icons";
import { SafetyBar } from "./components/SafetyBar";
import { useBench } from "./stores/benchStore";
import { useNav, type ViewName } from "./stores/navStore";
import { DeviceView } from "./views/DeviceView";
import { LiveView } from "./views/LiveView";
import { RecordingsView } from "./views/RecordingsView";
import { SettingsView } from "./views/SettingsView";

const VIEWS = { live: LiveView, recordings: RecordingsView, device: DeviceView, settings: SettingsView } as const satisfies Record<ViewName, unknown>;
const TAB_ICONS: Record<ViewName, (props: { className?: string }) => JSX.Element> = { live: LiveIcon, recordings: RecordingsIcon, device: DeviceIcon, settings: SettingsIcon };

export function App() {
  const { t } = useTranslation();
  const ready = useBench((s) => s.ready);
  const init = useBench((s) => s.init);
  const snapshot = useBench((s) => s.snapshot);
  const view = useNav((s) => s.view);
  const setView = useNav((s) => s.setView);

  useEffect(() => void init(), [init]);
  if (!ready || !snapshot) return <p className="muted empty">{t("common.loading")}</p>;

  const View = VIEWS[view];
  // Once connected, the throttle mode must be chosen before anything else.
  const mustChooseDriver = snapshot.connection.state === "connected" && snapshot.driver === null;

  return (
    <div className="app">
      <SafetyBar />
      <nav className="tabs">
        {(Object.keys(VIEWS) as ViewName[]).map((name) => {
          const TabIcon = TAB_ICONS[name];
          return (
            <button key={name} id={`tab-${name}`} className={view === name ? "active" : ""} onClick={() => setView(name)}>
              <TabIcon className="tab-icon" />{t(`nav.${name}`)}
            </button>
          );
        })}
      </nav>
      <AlarmStack />
      <main>
        <ErrorBoundary
          key={view}
          fallback={(reset) => (
            <div className="empty">
              <p className="warn"><WarningIcon /> {t("common.viewCrashed")}</p>
              <button onClick={reset}>{t("common.retry")}</button>
            </div>
          )}
        >
          <View />
        </ErrorBoundary>
      </main>
      {mustChooseDriver && <DriverDialog />}
    </div>
  );
}
