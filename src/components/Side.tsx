import { Link } from 'react-router-dom';
import type { Project } from '../lib/types';
import { canSeeAmounts, useStore } from '../data/store';
import { healthOf } from '../lib/health';
import { days, longDay, shortDay } from '../lib/dates';
import { latePayments, totals, upcoming } from '../lib/lists';
import { money } from '../lib/money';
import { Icon } from './icons';

export const HEALTH = [['Off track', 'off track', 'var(--status-off-track-text)'], ['At risk', 'at risk', 'var(--status-attention-line)'], ['On track', 'on track', 'var(--status-on-track-text)'], ['Paused', 'paused', 'var(--text-placeholder)'], ['Completed', 'completed', 'var(--border-strong)']] as const;

export function HealthKeys({ projects, all }: { projects: Project[]; all?: boolean }) {
  const { today } = useStore();
  return <div className="keys">{HEALTH.slice(0, all ? 5 : 3).map(([h, label, c]) => {
    const n = projects.filter(p => healthOf(p, today) === h).length;
    return n > 0 && <span key={h}><i className="dot" style={{ background: c }} />{n} {label}</span>;
  })}</div>;
}

export function Week({ projects }: { projects: Project[] }) {
  const { today } = useStore();
  const list = upcoming(projects, today);
  return (
    <section><h2>Next 7 days</h2>
      {list.length ? <ul>{list.map(e => <li className="event" key={e.id}><span className="sub"><span aria-hidden="true">{shortDay(e.on, today)}</span><span className="sr">{longDay(e.on, today)}</span></span><Link to={`/projects/${e.p.id}`}><span className="strong" style={{ textTransform: 'none' }}>{e.title[0].toUpperCase() + e.title.slice(1)}</span><br /><span className="sub small">{e.p.name}, {e.p.client}</span></Link></li>)}</ul>
        : <p className="sub small" style={{ paddingTop: 8 }}>Nothing is due this week.</p>}
    </section>
  );
}

export function LatePayments({ projects }: { projects: Project[] }) {
  const { me, today } = useStore();
  const mine = projects.filter(p => canSeeAmounts(me, p));
  const list = latePayments(mine, today);
  if (!mine.length) return null;
  return (
    <section>
      <div className="between"><h2>Late payments</h2><span className="strong num" style={{ paddingRight: 22 }}>{totals(list.map(l => ({ currency: l.p.currency, amount: l.owed }))).map(([c, n]) => money(n, c)).join(' and ')}</span></div>
      {list.slice(0, 4).map(l => <Link className="pay" key={l.m.id} to={`/projects/${l.p.id}?open=milestone:${l.m.id}`}><span className="grow"><span className="strong">{l.p.client}</span><br /><span className="small late">{l.m.name}, {days(l.days)} late</span></span><span className="strong num">{money(l.owed, l.p.currency)}</span><Icon name="right" size={14} /></Link>)}
      {!list.length && <p className="sub small" style={{ paddingTop: 8 }}>No payments are late.</p>}
    </section>
  );
}
