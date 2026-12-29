// Small inline SVG icons (no icon library dependency). Stroke-based, 1em square, and
// colored via `currentColor` so they follow the surrounding text (including the red
// safety-section title color) automatically.

import type { ReactNode, SVGProps } from "react";

type IconProps = Omit<SVGProps<SVGSVGElement>, "viewBox" | "fill" | "stroke">;

function Svg({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" width="1em" height="1em" aria-hidden="true" {...props}>
      {children}
    </svg>
  );
}

export function LiveIcon(props: IconProps) {
  return <Svg {...props}><path d="M3 12h4l3 8 4-16 3 8h4" /></Svg>;
}

export function RecordingsIcon(props: IconProps) {
  return <Svg {...props}><path d="M4 19V5a2 2 0 0 1 2-2h8l6 6v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" /><path d="M14 3v6h6" /></Svg>;
}

export function DeviceIcon(props: IconProps) {
  return <Svg {...props}><rect x="7" y="7" width="10" height="10" rx="1" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.5 4.5l2 2M17.5 17.5l2 2M4.5 19.5l2-2M17.5 6.5l2-2" /></Svg>;
}

export function SettingsIcon(props: IconProps) {
  return <Svg {...props}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.04 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.35a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.65 15a1.7 1.7 0 0 0-1.56-1.04H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.65 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.65a1.7 1.7 0 0 0 1.04-1.56V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.04 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.35 9c.14.52.5.95 1.01 1.17a1.7 1.7 0 0 0 .64.13H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.56 1.04Z" /></Svg>;
}

export function WarningIcon(props: IconProps) {
  return <Svg {...props}><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4M12 17h.01" /></Svg>;
}

export function GaugeIcon(props: IconProps) {
  return <Svg {...props}><path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" /><path d="M12 15l3-5" /><path d="M4.6 19a10 10 0 1 1 14.8 0" /></Svg>;
}

export function RecordDotIcon(props: IconProps) {
  return <Svg {...props}><circle cx="12" cy="12" r="8" /></Svg>;
}

export function PwmSignalIcon(props: IconProps) {
  return <Svg {...props}><path d="M3 16h3V8h4v12h4V8h4v8h3" /></Svg>;
}

export function JoystickIcon(props: IconProps) {
  return <Svg {...props}><circle cx="12" cy="5" r="2.4" /><path d="M12 7.4V14" /><rect x="6" y="14" width="12" height="6" rx="1.4" /></Svg>;
}

export function DisplayIcon(props: IconProps) {
  return <Svg {...props}><rect x="3" y="4" width="18" height="13" rx="1.5" /><path d="M8 21h8M12 17v4" /></Svg>;
}

export function CalibrationIcon(props: IconProps) {
  return <Svg {...props}><path d="M4 21V14M4 10V3M12 21v-8M12 9V3M20 21v-5M20 12V3" /><circle cx="4" cy="12" r="2" /><circle cx="12" cy="11" r="2" /><circle cx="20" cy="14" r="2" /></Svg>;
}

export function SpectrumIcon(props: IconProps) {
  return <Svg {...props}><path d="M3 12h2l2-7 3 14 3-10 2 5 2-3h4" /></Svg>;
}

export function StatsIcon(props: IconProps) {
  return <Svg {...props}><path d="M4 20V10M12 20V4M20 20v-7" /></Svg>;
}

export function EventsIcon(props: IconProps) {
  return <Svg {...props}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" /></Svg>;
}

export function CurveIcon(props: IconProps) {
  return <Svg {...props}><path d="M3 18c4 0 5-13 9-13s4 11 9 11" /></Svg>;
}

export function TareIcon(props: IconProps) {
  return <Svg {...props}><path d="M12 3v10" /><path d="M8 9l4 4 4-4" /><path d="M4 21h16" /></Svg>;
}

export function VerifyPointIcon(props: IconProps) {
  return <Svg {...props}><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.5 2.5L16 9.5" /></Svg>;
}

export function EditIcon(props: IconProps) {
  return <Svg {...props}><path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3Z" /><path d="M14 6l4 4" /></Svg>;
}

export function TrashIcon(props: IconProps) {
  return <Svg {...props}><path d="M4 7h16M9 7V4h6v3" /><path d="M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13" /><path d="M10 11v6M14 11v6" /></Svg>;
}

export function PlayIcon(props: IconProps) {
  return <Svg {...props}><path d="M7 4.5v15l13-7.5Z" fill="currentColor" stroke="none" /></Svg>;
}

export function PauseIcon(props: IconProps) {
  return <Svg {...props}><path d="M7 4.5h3v15H7ZM14 4.5h3v15h-3Z" fill="currentColor" stroke="none" /></Svg>;
}

export function RestartIcon(props: IconProps) {
  return <Svg {...props}><path d="M3 11a9 9 0 1 1 2.6 6.4" /><path d="M3 16v-5h5" /></Svg>;
}

/** "Save as": used for both the PDF and CSV export buttons. */
export function SaveIcon(props: IconProps) {
  return <Svg {...props}><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" /><path d="M17 21v-8H7v8M7 3v5h8" /></Svg>;
}

/** Marks a button as opening a dropdown menu. */
export function ChevronDownIcon(props: IconProps) {
  return <Svg {...props}><path d="M6 9l6 6 6-6" /></Svg>;
}

/** Marks a title as a link to another screen. */
export function ChevronRightIcon(props: IconProps) {
  return <Svg {...props}><path d="M9 6l6 6-6 6" /></Svg>;
}

/** A profile "transition" segment: an eased (S-curve) move to a target. */
export function TransitionIcon(props: IconProps) {
  return <Svg {...props}><path d="M4 18c4 0 4-12 8-12s4 12 8 12" /></Svg>;
}

/** A profile "level" segment: holds the current value for a duration. */
export function LevelIcon(props: IconProps) {
  return <Svg {...props}><path d="M4 9v6M20 9v6M4 12h16" /></Svg>;
}

/** A profile "ramp" segment: a straight, constant-slope move to a target. */
export function RampIcon(props: IconProps) {
  return <Svg {...props}><path d="M4 18L17 6" /><path d="M12 6h5v5" /></Svg>;
}

/** Creates something new (a profile, an entry...). */
export function PlusIcon(props: IconProps) {
  return <Svg {...props}><path d="M12 5v14M5 12h14" /></Svg>;
}

/** A six-dot drag handle, for reordering a list by dragging a row. */
export function GripIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="9" cy="6" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="9" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="9" cy="18" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="6" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="18" r="1.2" fill="currentColor" stroke="none" />
    </Svg>
  );
}
