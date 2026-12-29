import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import logo from "../assets/logo.png";
import { api } from "../services/backend";
import { useBench } from "../stores/benchStore";
import { formatDuration } from "../utils/units";
import { DriverDialog } from "./DriverDialog";
import { JoystickIcon, PwmSignalIcon } from "./Icons";

/**
 * Always-visible strip: connection, throttle mode, actuator state, recording
 * and the emergency stop. The stop button is never disabled and never asks
 * for confirmation.
 */
export function SafetyBar() {
  const { t } = useTranslation();
  const snapshot = useBench((s) => s.snapshot);
  const run = useBench((s) => s.run);
  const [changingDriver, setChangingDriver] = useState(false);

  // Space bar or Escape stops the motor from anywhere, unless the operator is typing.
  // Escape never closes a dialog in this app (see Dialog.tsx), so there is nothing for
  // it to conflict with; binding it here gives a second, off-hand-friendly stop key.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT");
      if ((e.code === "Space" || e.code === "Escape") && (!typing || e.ctrlKey)) {
        e.preventDefault();
        void api.estop();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!snapshot) return null;
  const c = snapshot.connection;
  const connected = c.state === "connected";
  const actuator = snapshot.actuator;
  const connectionText =
    c.state === "connected" ? t("conn.connected", { port: c.port })
    : c.state === "connecting" ? t("conn.connecting", { port: c.port })
    : c.state === "lost" ? `${t("conn.lost")}: ${c.reason}`
    : t(`conn.${c.state}`);

  return (
    <header className="safety-bar">
      <div className="bar-group">
        <span className="brand">
          <img src={logo} alt="" className="brand-logo" />
          <span className="brand-title">TestBench</span>
        </span>
        <span className={`chip conn-${c.state}`} title={connectionText}>{connectionText}</span>
        {connected && actuator !== "armed" && !snapshot.recording && <button className="link" onClick={() => void run(() => api.disconnect())}>{t("conn.disconnect")}</button>}
        {connected && snapshot.link.frames_lost > 0 && <span className="chip warn">{t("conn.framesLost", { count: snapshot.link.frames_lost })}</span>}
      </div>

      <div className="bar-group">
        {snapshot.recording && <span className="chip rec">● {t("rec.active")} {formatDuration(snapshot.recording.elapsed_s)}</span>}
        {actuator === "e_stop" && snapshot.status?.estop_cause && snapshot.status.estop_cause !== "command" && (
          <span className="chip warn">{t(`safety.estopCause.${snapshot.status.estop_cause}`)}</span>
        )}
      </div>

      {connected && (
        <div className="bar-group">
          <button className="chip button" disabled={actuator === "armed"} onClick={() => setChangingDriver(true)}>
            {snapshot.driver === "nano_pwm" ? <PwmSignalIcon /> : snapshot.driver === "manual" ? <JoystickIcon /> : null}
            {snapshot.driver ? t(`driver.${snapshot.driver}.name`) : t("driver.notChosen")}
          </button>
          <span className="bar-sep" />
          <span
            className={`state state-${actuator ?? "none"}`}
            title={actuator === "e_stop" && snapshot.status?.estop_cause ? t(`safety.estopCause.${snapshot.status.estop_cause}`) : undefined}
          >
            {t(`actuator.${actuator ?? "none"}`)}
          </span>
          {actuator === "e_stop" && <button onClick={() => void run(() => api.clearEstop())}>{t("safety.clearEstop")}</button>}
          {actuator === "failsafe" && <button onClick={() => void run(() => api.disarm())} title={t("safety.failsafeHint")}>{t("safety.disarm")}</button>}
          <button id="estop" className="estop" title={t("safety.estopHint")} onClick={() => void api.estop()}>{t("safety.estop")}</button>
        </div>
      )}

      {changingDriver && <DriverDialog onClose={() => setChangingDriver(false)} />}
    </header>
  );
}
