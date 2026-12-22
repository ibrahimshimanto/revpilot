import { useStore } from '../data/store';
import { actions, firstName, greeting } from '../lib/lists';
import { ActionList } from '../components/ActionList';
import { HealthKeys, LatePayments, Week } from '../components/Side';

export function Home() {
  const { me, projects, today, readOnly } = useStore();
  const open = projects.filter(p => !['closed', 'cancelled'].includes(p.stage));
  const list = actions(open, today);
  const now = list.filter(a => a.due <= today);
  const soon = list.filter(a => a.due > today);
  const first = now[0];

  if (!open.length)
    return <div className="surface"><div className="page"><h1>Welcome, {firstName(me)}</h1><section className="stack" style={{ gap: 6, maxWidth: 440 }}><h2 className="h-panel">No projects yet</h2><p className="sub">When you are added to a project, its dates, blockers and next steps show here.</p></section></div></div>;

  return (
    <div className="surface"><div className="page">
      <header className="stack" style={{ gap: 8 }}><h1>{greeting(readOnly ? undefined : 9)}, {firstName(me)}</h1>
        <p className="sub">{first ? `Start with ${first.sub.split(',')[0]}. ${first.title}${first.late ? `, ${first.when}` : ''}.` : 'Nothing needs you today.'}</p></header>
      <div className="columns">
        <div className="stack" style={{ gap: 32 }}>
          <section className="section"><h2>Needs you today</h2>{now.length ? <ActionList items={now} first /> : <div className="box"><div style={{ padding: '20px 16px' }}><p className="strong">All clear</p><p className="sub small">Anything late, due or blocked will show here.</p></div></div>}</section>
          {soon.length > 0 && <section className="section"><h2>Coming up</h2><ActionList items={soon} /></section>}
        </div>
        <div className="stack" style={{ gap: 36 }}>
          <section className="section" style={{ gap: 10 }}><h2>Your projects</h2><HealthKeys projects={open} /></section>
          <Week projects={open} />
          <LatePayments projects={projects} />
        </div>
      </div>
    </div></div>
  );
}
