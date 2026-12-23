import { cloneElement, useId, type ReactElement, type ReactNode } from 'react';
import type { Health } from '../lib/types';
import { Icon } from './icons';

export const Status = ({ health }: { health: Health }) => <span className="badge" data-health={health}>{health}</span>;
export const PaymentLate = () => <span className="badge payment"><Icon name="wallet" size={14} />Payment late</span>;
export const Avatar = ({ name }: { name: string }) => (
  <span className="avatar" aria-hidden="true">{name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}</span>
);

export function Field({ label, error, hint, hideLabel, children }: { label: string; error?: string; hint?: string; hideLabel?: boolean; children: ReactElement<Record<string, unknown>> }) {
  const id = useId();
  const described = [error && `${id}-e`, hint && `${id}-h`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id} className={hideLabel ? 'sr' : undefined}>{label}</label>
      {cloneElement(children, { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': described })}
      {error && <span className="error" id={`${id}-e`}>{error}</span>}
      {hint && <span className="sub small" id={`${id}-h`}>{hint}</span>}
    </div>
  );
}

export function Panel({ title, sub, late, onClose, children }: { title: string; sub?: string; late?: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <aside className="panel" aria-label={title}>
      <div className="stack" style={{ gap: 4 }}>
        <div className="between"><h2 className="h-panel">{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button></div>
        {sub && <p className={late ? 'late' : 'sub'}>{sub}</p>}
      </div>
      {children}
    </aside>
  );
}

export function Tabs<T extends string>({ items, value, onChange, label }: { items: { id: T; count?: number }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {items.map(t => <button key={t.id} role="tab" aria-selected={t.id === value} onClick={() => onChange(t.id)}>{t.id}{t.count !== undefined && <span className="num">{t.count}</span>}</button>)}
    </div>
  );
}

export const Facts = ({ rows }: { rows: ([string, ReactNode, boolean?] | false)[] }) => (
  <dl className="facts">{rows.filter(r => r !== false).map(([k, v, bad]) => <div key={k}><dt>{k}</dt><dd className={bad ? 'late num' : 'num'}>{v}</dd></div>)}</dl>
);
