import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { api, errorMessage } from "../services/backend";
import type { Profile } from "../services/types";
import { useBench } from "../stores/benchStore";
import { useNav } from "../stores/navStore";
import { Sep } from "./Fields";
import { ChevronRightIcon, EditIcon, PlayIcon, PlusIcon } from "./Icons";
import { InfoTip } from "./InfoTip";
import { blankProfile, ProfileEditor, TEMPLATE_KEY } from "./ProfileEditor";
import { ProfileSparkline } from "./ProfileSparkline";

function formatDuration(s: number): string {
  const m = Math.floor(s / 60), r = Math.round(s % 60);
  return m > 0 ? `${m}m ${r}s` : `${r}s`;
}

/**
 * The "Perfil de prueba" subsection of the throttle panel: pick a template or saved
 * profile, edit, run, abort. Its own heading carries the Run/Abort button (next to the
 * title, same spot the throttle panel's own Arm/Disarm control uses), so the picker row
 * below is free to give the dropdown itself the width it needs instead of sharing that
 * row with a label and a third button.
 */
export function ProfilePanel() {
  const { t } = useTranslation();
  const snapshot = useBench((s) => s.snapshot)!;
  const settings = useBench((s) => s.settings)!;
  const run = useBench((s) => s.run);
  const setView = useNav((s) => s.setView);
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

  return (
    <div className="panel-sub">
      <div className="panel-sub-head">
        <h4>
          <button type="button" className="panel-sub-title-link" title={t("profile.goToSettings")} onClick={() => setView("settings")}>
            {t("profile.title")} <ChevronRightIcon />
          </button>
          {selected && <InfoTip text={displayDescription(selected)} />}
        </h4>
        {snapshot.profile ? (
          <button className="primary" onClick={() => void api.abortProfile()}>{t("throttle.abort")}</button>
        ) : (
          <button type="button" className="icon-btn accent" disabled={!armed || !selected || !!validation} title={t("throttle.run")} aria-label={t("throttle.run")} onClick={() => selected && void run(() => api.runProfile(selected))}>
            <PlayIcon />
          </button>
        )}
      </div>
      <div className="row profile-row">
        <div className="profile-picker">
          <select id="profile" aria-label={t("profile.title")} value={name} onChange={(e) => setName(e.target.value)}>
            {all.map((p) => <option key={p.name} value={p.name}>{displayName(p)}</option>)}
          </select>
          {selected && <ProfileSparkline segments={selected.segments} title={displayName(selected)} />}
        </div>
        <button
          type="button"
          className="icon-btn"
          disabled={!selected}
          title={t("profile.edit")}
          aria-label={t("profile.edit")}
          // Editing a built-in template opens a renamed copy, not the template itself: tb-core
          // generates templates on the fly (there is no file to overwrite), so saving without
          // renaming would instead create a *saved* profile sharing the template's exact name,
          // which then shows up as an apparent duplicate in this same picker.
          onClick={() => selected && setEditing(isSaved ? selected : { ...selected, name: t("profile.copyOf", { name: displayName(selected) }) })}
        >
          <EditIcon />
        </button>
        <button type="button" className="icon-btn" title={t("profile.new")} aria-label={t("profile.new")} onClick={() => setEditing(blankProfile(t("profile.newName")))}>
          <PlusIcon />
        </button>
      </div>
      {snapshot.profile ? (
        <p className="small">
          {t("throttle.running", { name: snapshot.profile.name, elapsed: formatDuration(snapshot.profile.elapsed_s), total: formatDuration(snapshot.profile.total_s) })}
          <Sep />{t(`profile.kind.${snapshot.profile.segment_kind || "level"}`)} #{snapshot.profile.segment_index + 1}
          {snapshot.profile.measuring && <><Sep /><strong>{t("profile.measuring")}</strong></>}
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
    </div>
  );
}
