import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { api, errorMessage } from "../services/backend";
import type { Profile } from "../services/types";
import { useBench } from "../stores/benchStore";
import { SelectField } from "./Fields";
import { blankProfile, ProfileEditor } from "./ProfileEditor";
import { ProfileSparkline } from "./ProfileSparkline";

function formatDuration(s: number): string {
  const m = Math.floor(s / 60), r = Math.round(s % 60);
  return m > 0 ? `${m}m ${r}s` : `${r}s`;
}

// The six built-in templates are sent with their fixed English name/description
// (tb-core has no i18n of its own); this maps that name to the matching
// `profile.templates.*` key so they show translated. A saved (user-named)
// profile has no entry here and falls back to its own literal name/description.
const TEMPLATE_KEY: Record<string, string> = {
  "Staircase with return to zero": "staircaseReturn",
  "Continuous staircase": "continuousStaircase",
  "Warm-up": "warmUp",
  "Slow ramp up and down": "slowRamp",
  "Eased step response": "stepResponse",
  "Endurance hold": "enduranceHold",
};

/** The "Test profile" card: pick a template or saved profile, edit, run, abort. */
export function ProfilePanel() {
  const { t } = useTranslation();
  const snapshot = useBench((s) => s.snapshot)!;
  const settings = useBench((s) => s.settings)!;
  const run = useBench((s) => s.run);
  const armed = snapshot.actuator === "armed";

  const [templates, setTemplates] = useState<Profile[]>([]);
  const [saved, setSaved] = useState<Profile[]>([]);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<Profile | null>(null);
  const [validation, setValidation] = useState<string | null>(null);

  const refresh = () => {
    void api.builtinProfiles().then((list) => {
      setTemplates(list);
      setName((current) => current || (list[0]?.name ?? ""));
    });
    void api.listProfiles().then(setSaved);
  };
  useEffect(refresh, [settings.safety.max_throttle]);

  const all = [...templates, ...saved];
  const selected = all.find((p) => p.name === name);
  const isSaved = saved.some((p) => p.name === name);
  const displayName = (p: Profile) => (TEMPLATE_KEY[p.name] ? t(`profile.templates.${TEMPLATE_KEY[p.name]}.name`) : p.name);
  const displayDescription = (p: Profile) => (TEMPLATE_KEY[p.name] ? t(`profile.templates.${TEMPLATE_KEY[p.name]}.description`) : p.description);

  useEffect(() => {
    if (!selected) { setValidation(null); return; }
    let cancelled = false;
    api.validateProfile(selected).then(() => !cancelled && setValidation(null)).catch((e) => !cancelled && setValidation(errorMessage(e)));
    return () => { cancelled = true; };
  }, [selected]);

  const deleteSelected = async () => {
    if (!isSaved) return;
    await run(() => api.deleteProfile(name));
    refresh();
  };

  return (
    <>
      <div className="row profile-row">
        <SelectField
          id="profile"
          label={t("profile.title")}
          info={selected ? displayDescription(selected) : undefined}
          value={name}
          options={all.map((p) => ({ value: p.name, label: displayName(p) }))}
          onChange={(v) => setName(v ?? "")}
        />
        {selected && <ProfileSparkline segments={selected.segments} />}
        <button onClick={() => setEditing(selected ?? blankProfile(t("profile.newName")))}>{t("profile.edit")}</button>
        {isSaved && <button className="link" onClick={() => void deleteSelected()}>{t("profile.deleteSaved")}</button>}
        <span className="grow" />
        {snapshot.profile ? (
          <button className="primary" onClick={() => void api.abortProfile()}>{t("throttle.abort")}</button>
        ) : (
          <button disabled={!armed || !selected || !!validation} onClick={() => selected && void run(() => api.runProfile(selected))}>{t("throttle.run")}</button>
        )}
      </div>
      {snapshot.profile ? (
        <p className="small">
          {t("throttle.running", { name: snapshot.profile.name, elapsed: formatDuration(snapshot.profile.elapsed_s), total: formatDuration(snapshot.profile.total_s) })}
          {" · "}{t(`profile.kind.${snapshot.profile.segment_kind || "level"}`)} #{snapshot.profile.segment_index + 1}
          {snapshot.profile.measuring && <> · <strong>{t("profile.measuring")}</strong></>}
        </p>
      ) : (
        validation && <p className="small warn">{validation}</p>
      )}
      {editing && (
        <ProfileEditor
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={(p) => { setEditing(null); setName(p.name); refresh(); }}
        />
      )}
    </>
  );
}
