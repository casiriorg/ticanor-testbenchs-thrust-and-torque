import { useState } from "react";
import { useTranslation } from "react-i18next";

import { api } from "../services/backend";
import type { ChannelDescriptor, CheckPointResult } from "../services/types";
import { SENSOR } from "../services/types";
import { useBench } from "../stores/benchStore";
import { Dialog } from "./Dialog";
import { NumberField } from "./Fields";

/**
 * One-point check (docs/calibration.md, "Quick check"): hangs a known mass
 * and compares the reading with the reference. Never changes the channel's
 * calibration.
 */
export function CheckPointDialog({ channel, onClose }: { channel: ChannelDescriptor; onClose: () => void }) {
  const { t } = useTranslation();
  const settings = useBench((s) => s.settings)!;
  const run = useBench((s) => s.run);
  const isTorque = channel.sensor_type === SENSOR.torque;
  const [mass, setMass] = useState<number | null>(null);
  const [geometry, setGeometry] = useState<number | null>(isTorque ? settings.calibration.torque_arm_mm : settings.calibration.force_ratio);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CheckPointResult | null>(null);

  const check = async () => {
    if (mass === null || geometry === null) return;
    setBusy(true);
    const r = await run(() => api.checkPoint(channel.id, mass, geometry));
    setBusy(false);
    if (r) setResult(r);
  };

  return (
    <Dialog title={t("check.title", { name: channel.name })} onClose={onClose} actions={<button onClick={onClose}>{t("common.close")}</button>}>
      <div className="form-grid">
        <NumberField id="check-mass" label={t("check.mass")} value={mass} onChange={setMass} />
        <NumberField
          id="check-geometry"
          label={isTorque ? t("check.arm") : t("check.ratio")}
          value={geometry}
          onChange={setGeometry}
        />
      </div>
      <button className="primary" disabled={busy || mass === null || geometry === null} onClick={() => void check()}>
        {busy ? t("check.checking") : t("check.run")}
      </button>
      {result && (
        <p className={`small ${result.pass ? "ok" : "warn"}`}>
          {t("check.reference")}: <strong>{result.reference.toFixed(4)}</strong> · {t("check.reading")}: <strong>{result.reading.toFixed(4)}</strong>
          {" · "}
          {t("check.difference")}: <strong>{result.difference_pct.toFixed(2)} %</strong>
          {" · "}
          <strong>{result.pass ? t("check.pass") : t("check.fail")}</strong>
          {" "}({t("check.tolerance")}: {result.tolerance_pct.toFixed(2)} %)
        </p>
      )}
    </Dialog>
  );
}
