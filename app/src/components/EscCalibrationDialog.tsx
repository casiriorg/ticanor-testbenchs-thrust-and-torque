import { useState } from "react";
import { useTranslation } from "react-i18next";

import { api } from "../services/backend";
import { useBench } from "../stores/benchStore";
import { Dialog } from "./Dialog";

type Step = "intro" | "max" | "min" | "done";

/**
 * Guided ESC calibration: drives the throttle to the configured maximum and
 * then to zero, the same sequence most ESCs expect to learn their signal
 * range. It arms and commands the throttle through the normal API, so every
 * safety layer (ceiling, rise limit, watchdog, e-stop) stays in force.
 */
export function EscCalibrationDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>("intro");
  const [confirmed, setConfirmed] = useState(false);
  const settings = useBench((s) => s.settings);
  const run = useBench((s) => s.run);
  if (!settings) return null;
  const max = settings.safety.max_throttle;
  const maxPct = Math.round(max * 100);

  const close = async (disarmFirst: boolean) => {
    if (disarmFirst) await run(() => api.disarm());
    onClose();
  };

  const start = async () => {
    const armed = await run(() => api.arm(confirmed).then(() => true));
    if (!armed) return;
    const driven = await run(() => api.setThrottle(max).then(() => true));
    if (!driven) { await run(() => api.disarm()); return; }
    setStep("max");
  };

  const toMin = async () => {
    const driven = await run(() => api.setThrottle(0).then(() => true));
    if (!driven) return;
    setStep("min");
  };

  const finish = async () => {
    await run(() => api.disarm());
    setStep("done");
  };

  return (
    <Dialog
      title={t("device.escCal.title")}
      onClose={() => void close(step === "max" || step === "min")}
      actions={
        step === "intro" ? (
          <>
            <button onClick={() => void close(false)}>{t("common.cancel")}</button>
            <button className="danger" disabled={!confirmed} onClick={() => void start()}>{t("device.escCal.start")}</button>
          </>
        ) : step === "max" ? (
          <>
            <button onClick={() => void close(true)}>{t("common.cancel")}</button>
            <button className="primary" onClick={() => void toMin()}>{t("device.escCal.next")}</button>
          </>
        ) : step === "min" ? (
          <>
            <button onClick={() => void close(true)}>{t("common.cancel")}</button>
            <button className="primary" onClick={() => void finish()}>{t("device.escCal.finish")}</button>
          </>
        ) : (
          <button className="primary" onClick={() => void close(false)}>{t("common.close")}</button>
        )
      }
    >
      {step === "intro" && (
        <>
          <p>{t("device.escCal.introP1")}</p>
          <p className="notice">{t("device.escCal.introWarn")}</p>
          {maxPct < 100 && <p className="muted small">{t("device.escCal.introMax", { max: maxPct })}</p>}
          <label className="check big">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            {t("device.escCal.confirm")}
          </label>
        </>
      )}
      {step === "max" && (
        <>
          <p>{t("device.escCal.maxP1", { max: maxPct })}</p>
          <p className="muted small">{t("device.escCal.maxP2")}</p>
        </>
      )}
      {step === "min" && (
        <>
          <p>{t("device.escCal.minP1")}</p>
          <p className="muted small">{t("device.escCal.minP2")}</p>
        </>
      )}
      {step === "done" && <p>{t("device.escCal.doneP1")}</p>}
    </Dialog>
  );
}
