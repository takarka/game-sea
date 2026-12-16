import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { UiIcon, type IconName } from './UiIcon';
import './kit.css';

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'>;

/**
 * Medal: round 60 px paper button with an icon. Opens or shows something.
 * `label` is required and becomes the aria-label; `caption` is an optional small word under the circle.
 * `face` replaces the icon (e.g. the language letters ҚАЗ / РУС).
 */
export function Medal({ icon, face, label, caption, badge, small, pressed, className, ...rest }: ButtonProps & {
  icon?: IconName;
  face?: ReactNode;
  label: string;
  caption?: string;
  /** Coral mark in the corner: "new" / attention. */
  badge?: ReactNode;
  small?: boolean;
  pressed?: boolean;
}) {
  return (
    <button type="button" {...rest} aria-label={label} aria-pressed={pressed}
      className={['kit-medal', small && 'kit-medal-small', pressed && 'is-on', className].filter(Boolean).join(' ')}>
      <span className="kit-face">
        {face ?? (icon && <UiIcon name={icon} />)}
        {badge !== undefined && badge !== false && <span className="kit-badge">{badge}</span>}
      </span>
      {caption && <span className="kit-caption">{caption}</span>}
    </button>
  );
}

/** Primary: the one big round action on a screen (84–88 px). Sun = sail / main, leaf = yes. */
export function PrimaryButton({ icon, label, caption, variant = 'sun', className, ...rest }: ButtonProps & {
  icon: IconName;
  label: string;
  caption?: string;
  variant?: 'sun' | 'leaf';
}) {
  return (
    <button type="button" {...rest} aria-label={label}
      className={['kit-primary', `kit-${variant}`, className].filter(Boolean).join(' ')}>
      <span className="kit-face"><UiIcon name={icon} /></span>
      {caption && <span className="kit-caption">{caption}</span>}
    </button>
  );
}

/** "Yes" pill: leaf green, white check plus a short word or a price. */
export function YesPill({ label, children, icon = 'check', className, ...rest }: ButtonProps & {
  label: string;
  icon?: IconName;
  children?: ReactNode;
}) {
  return (
    <button type="button" {...rest} aria-label={label} className={['kit-yes', className].filter(Boolean).join(' ')}>
      <UiIcon name={icon} />
      {children !== undefined && <span className="kit-yes-text">{children}</span>}
    </button>
  );
}

/** Plaque: a counter (not a button). Optional progress bar 0..1 under the number. */
export function Plaque({ icon, value, label, progress, className }: {
  icon: ReactNode;
  value: ReactNode;
  label: string;
  progress?: number;
  className?: string;
}) {
  return (
    <div className={['kit-plaque', className].filter(Boolean).join(' ')} role="group" aria-label={label}>
      <span className="kit-plaque-icon" aria-hidden="true">{icon}</span>
      <span className="kit-plaque-body" aria-hidden="true">
        <b>{value}</b>
        {progress !== undefined && (
          <span className="kit-progress"><i style={{ width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%` }} /></span>
        )}
      </span>
    </div>
  );
}
