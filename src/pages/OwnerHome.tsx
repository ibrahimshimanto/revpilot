import { Link } from 'react-router-dom';
import { useStore } from '../data/store';
import { healthOf, needsOwner, offTrackFor, reasons } from '../lib/health';
import { days, daysBetween } from '../lib/dates';
import { firstName, greeting } from '../lib/lists';
import { ActionList, type Action } from '../components/ActionList';
import { HEALTH, HealthKeys, LatePayments, Week } from '../components/Side';
import { Avatar } from '../components/ui';
import { Icon } from '../components/icons';

export function OwnerHome() {
  const { me, people, projects, today, readOnly } = useStore();
  const open = projects.filter(p => !['closed', 'cancelled'].includes(p.stage));
  const manager = (id: string) => people.find(p => p.id === id)?.name ?? id;
  const decisions = open.flatMap((p): (Action & { rank: number })[] => {
    const why = needsOwner(p, today);
    if (!why) return [];
    const n = offTrackFor(p, today), moved = p.plannedEnd ? daysBetween(p.originalEnd, p.plannedEnd) : 0;
    return [{
      id: p.id, title: why === 'stuck' ? `${p.name} is stuck` : `${p.name} has a new plan`, sub: `${p.client}, managed by ${manager(p.managerId)}`, rank: why === 'stuck' ? n + 1000 : moved,
      when: why === 'stuck' ? `Off track ${days(n)}` : `Moved ${days(moved)}`, late: why === 'stuck', button: why === 'stuck' ? 'Step in' : 'Review plan', to: `/projects/${p.id}${why === 'stuck' ? '' : '?open=date'}`,
    }];
  }).sort((a, b) => b.rank - a.rank);
  const worst = decisions[0] && open.find(p => p.id === decisions[0].id)!;
  const managers = people.filter(m => open.some(p => p.managerId === m.id));

  return (
    <div className="surface"><div className="page" style={{ gap: 32 }}>
      <header className="stack" style={{ gap: 8 }}><h1>{greeting(readOnly ? undefined : 9)}, {firstName(me)}</h1>
        <p className="sub">{worst ? `Start with ${worst.name}. ${reasons(worst, today)[0].title}.` : 'Nothing is waiting for your decision.'}</p></header>
      <section className="section"><h2>{open.length} open projects</h2>
        <div className="bar" aria-hidden="true">{HEALTH.map(([h, , c]) => { const n = open.filter(p => healthOf(p, today) === h).length; return n > 0 && <i key={h} style={{ flex: n, background: c }} />; })}</div>
        <HealthKeys projects={open} all /></section>
      <div className="columns">
        <div className="stack" style={{ gap: 32 }}>
          <section className="section"><h2>Needs your decision</h2>{decisions.length ? <ActionList items={decisions} first /> : <div className="box"><div style={{ padding: '20px 16px' }}><p className="strong">No decisions waiting</p><p className="sub small">A project appears here when it stays off track for 3 working days.</p></div></div>}</section>
          <section className="section"><h2>Project managers</h2>
            <ul className="box">{managers.map(m => { const own = open.filter(p => p.managerId === m.id); return (
              <li key={m.id}><Link className="milestone" to={`/projects?manager=${encodeURIComponent(m.id)}`}><Avatar name={m.name} /><span className="grow"><span className="strong">{m.name}</span><br /><span className="sub small">{own.length} open {own.length === 1 ? 'project' : 'projects'}</span></span><HealthKeys projects={own} /><Icon name="right" size={16} /></Link></li>); })}</ul></section>
        </div>
        <div className="stack" style={{ gap: 36 }}><LatePayments projects={projects} /><Week projects={open} /></div>
      </div>
    </div></div>
  );
}
