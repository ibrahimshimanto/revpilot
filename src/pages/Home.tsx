import { Link } from 'react-router-dom';
import { useStore } from '../data/store';
import { canSeeAmounts, has, isOwner } from '../lib/access';
import { healthOf, needsOwner, offTrackFor, reasons } from '../lib/health';
import { days, daysBetween, longDay, shortDay } from '../lib/dates';
import { actions, firstName, greeting } from '../lib/lists';
import { collectedIn, entries, forecast, invoices, monthOf, monthName } from '../lib/finance';
import { clashes, load, mondayOf } from '../lib/resources';
import { money } from '../lib/money';
import { ActionList, type Action } from '../components/ActionList';
import { HEALTH, HealthKeys, LatePayments, Week } from '../components/Side';
import { Avatar } from '../components/ui';
import { Icon } from '../components/icons';

const AllClear = ({ title, text }: { title: string; text: string }) => <div className="box"><div style={{ padding: '20px 16px' }}><p className="strong">{title}</p><p className="sub small">{text}</p></div></div>;
const sum = (m: Map<string, number>) => entries(m).map(([c, n]) => money(n, c)).join(' and ') || money(0);

/** Roles add up: everyone sees one Home with a section for each of their roles. */
export function Home() {
  const { me, projects, today, readOnly, org } = useStore();
  const open = projects.filter(p => !['closed', 'cancelled'].includes(p.stage) && !p.archived);
  const owner = isOwner(me);
  const sections = owner ? ['portfolio'] : [
    has(me, 'Admin') && 'portfolio',
    me.roles.includes('Project manager') && 'work',
    me.roles.includes('Finance') && 'money',
    me.roles.includes('Resource manager') && 'staffing',
    me.roles.includes('Team member') && 'team',
  ].filter(Boolean) as string[];
  const mineOpen = open.filter(p => p.managerId === me.id);
  const first = sections[0] === 'portfolio'
    ? (() => { const worst = open.filter(p => needsOwner(p, today, org.notifications.ownerAlertDays)).sort((a, b) => offTrackFor(b, today) - offTrackFor(a, today))[0]; return worst ? `Start with ${worst.name}. ${reasons(worst, today)[0].title}.` : 'Nothing is waiting for your decision.'; })()
    : sections[0] === 'work' ? (() => { const a = actions(mineOpen, today).find(x => x.due <= today); return a ? `Start with ${a.sub.split(',')[0]}. ${a.title}${a.late ? `, ${a.when}` : ''}.` : 'Nothing needs you today.'; })()
    : sections[0] === 'money' ? 'Here is where the money stands today.'
    : sections[0] === 'staffing' ? 'Here is who is booked, and what is waiting for you.'
    : 'Here is your week.';

  return (
    <div className="surface"><div className="page" style={{ gap: 36 }}>
      <header className="stack" style={{ gap: 8 }}><h1>{greeting(readOnly ? undefined : 9)}, {firstName(me)}</h1><p className="sub">{first}</p>
        {sections.length > 1 && <p className="sub small">You have {sections.length} roles, so Home shows each of them below.</p>}</header>
      {sections.map(s => <div key={s}>{s === 'portfolio' ? <Portfolio /> : s === 'work' ? <MyWork /> : s === 'money' ? <MoneySection /> : s === 'staffing' ? <Staffing /> : <TeamWeek />}</div>)}
    </div></div>
  );
}

function Portfolio() {
  const { people, projects, today, org } = useStore();
  const open = projects.filter(p => !['closed', 'cancelled'].includes(p.stage) && !p.archived);
  const manager = (id: string) => people.find(p => p.id === id)?.name ?? id;
  const decisions = open.flatMap((p): (Action & { rank: number })[] => {
    const why = needsOwner(p, today, org.notifications.ownerAlertDays);
    if (!why) return [];
    const n = offTrackFor(p, today), moved = p.plannedEnd ? daysBetween(p.originalEnd, p.plannedEnd) : 0;
    return [{
      id: p.id, title: why === 'stuck' ? `${p.name} is stuck` : `${p.name} has a new plan`, sub: `${p.client}, managed by ${manager(p.managerId)}`, rank: why === 'stuck' ? n + 1000 : moved,
      when: why === 'stuck' ? `Off track ${days(n)}` : `Moved ${days(moved)}`, late: why === 'stuck', button: why === 'stuck' ? 'Step in' : 'Review plan', to: `/projects/${p.id}${why === 'stuck' ? '' : '?open=date'}`,
    }];
  }).sort((a, b) => b.rank - a.rank);
  const managers = people.filter(m => open.some(p => p.managerId === m.id));
  return (
    <div className="stack" style={{ gap: 32 }}>
      <section className="section"><h2>{open.length} open projects</h2>
        <div className="bar" aria-hidden="true">{HEALTH.map(([h, , c]) => { const n = open.filter(p => healthOf(p, today) === h).length; return n > 0 && <i key={h} style={{ flex: n, background: c }} />; })}</div>
        <HealthKeys projects={open} all /></section>
      <div className="columns">
        <div className="stack" style={{ gap: 32 }}>
          <section className="section"><h2>Needs your decision</h2>{decisions.length ? <ActionList items={decisions} first /> : <AllClear title="No decisions waiting" text={`A project appears here when it stays off track for ${org.notifications.ownerAlertDays} working days, or when its plan keeps moving.`} />}</section>
          <section className="section"><h2>Project managers</h2>
            <ul className="box">{managers.map(m => { const own = open.filter(p => p.managerId === m.id); return (
              <li key={m.id}><Link className="milestone" to={`/projects?manager=${encodeURIComponent(m.id)}`}><Avatar name={m.name} /><span className="grow"><span className="strong">{m.name}</span><br /><span className="sub small">{own.length} open {own.length === 1 ? 'project' : 'projects'}</span></span><HealthKeys projects={own} /><Icon name="right" size={16} /></Link></li>); })}</ul></section>
        </div>
        <div className="stack" style={{ gap: 36 }}><LatePayments projects={projects} /><Week projects={open} /></div>
      </div>
    </div>
  );
}

function MyWork() {
  const { me, projects, today } = useStore();
  const open = projects.filter(p => !['closed', 'cancelled'].includes(p.stage) && !p.archived && p.managerId === me.id);
  const list = actions(open, today);
  const now = list.filter(a => a.due <= today), soon = list.filter(a => a.due > today);
  if (!open.length) return <section className="section"><h2>Your projects</h2><AllClear title="No projects yet" text="Projects you manage show here, with what is late, due or blocked." /></section>;
  return (
    <div className="columns">
      <div className="stack" style={{ gap: 32 }}>
        <section className="section"><h2>Needs you today</h2>{now.length ? <ActionList items={now} first /> : <AllClear title="All clear" text="Anything late, due or blocked will show here." />}</section>
        {soon.length > 0 && <section className="section"><h2>Coming up</h2><ActionList items={soon} /></section>}
      </div>
      <div className="stack" style={{ gap: 36 }}>
        <section className="section" style={{ gap: 10 }}><h2>Your projects</h2><HealthKeys projects={open} /></section>
        <Week projects={open} />
        <LatePayments projects={projects.filter(p => p.managerId === me.id)} />
      </div>
    </div>
  );
}

function MoneySection() {
  const { me, projects, today } = useStore();
  const mine = projects.filter(p => canSeeAmounts(me, p));
  const rows = invoices(mine, today);
  const late = rows.filter(r => r.state === 'Late'), toSend = rows.filter(r => r.state === 'Not sent');
  const month = monthOf(today);
  const next = forecast(mine, today, 1)[0];
  const items: Action[] = [
    ...late.slice(0, 4).map(r => ({ id: `l${r.m.id}`, title: `${money(r.owed, r.p.currency)} from ${r.p.client}`, sub: `${r.m.name}, ${r.p.name}`, when: `${days(r.daysLate)} late`, late: true, button: 'Write reminder', to: `/projects/${r.p.id}?open=milestone:${r.m.id}` })),
    ...toSend.slice(0, 3).map(r => ({ id: `s${r.m.id}`, title: `Send the invoice for ${r.m.name}`, sub: `${r.p.name}, ${r.p.client}`, when: r.m.approvedOn ? `Approved ${shortDay(r.m.approvedOn, today)}` : 'Approved', late: false, button: 'Record invoice', to: `/financials?invoice=${r.p.id}:${r.m.id}` })),
  ];
  return (
    <div className="stack" style={{ gap: 24 }}>
      <div className="tiles">
        <Link className="tile" to="/financials?tab=Profit+and+loss"><span className="sub small">Collected in {monthName(month, today)}</span><span className="tile-num num">{sum(collectedIn(mine, month))}</span></Link>
        <Link className="tile" to="/financials?tab=Profit+and+loss"><span className="sub small">Still expected in {monthName(month, today)}</span><span className="tile-num num">{sum(next.money)}</span></Link>
        <Link className="tile" to="/financials?tab=Late"><span className="sub small">Late, {late.length} {late.length === 1 ? 'invoice' : 'invoices'}</span><span className={`tile-num num ${late.length ? 'late' : ''}`}>{sum(late.reduce((m, r) => m.set(r.p.currency, (m.get(r.p.currency) ?? 0) + r.owed), new Map<string, number>()))}</span></Link>
      </div>
      <section className="section"><h2>Money that needs you</h2>{items.length ? <ActionList items={items} first /> : <AllClear title="Nothing late, nothing to send" text="Late payments and invoices to send show here." />}</section>
    </div>
  );
}

function Staffing() {
  const { people, projects, bookings, timeOff, today } = useStore();
  const requests = bookings.filter(b => b.status === 'requested');
  const offAsks = timeOff.filter(t => t.status === 'requested');
  const over = clashes(people.filter(p => p.status !== 'removed'), bookings, timeOff, today, 4);
  const unstaffed = projects.filter(p => p.stage === 'active' && p.unstaffedRole && daysBetween(today, p.start) <= 14);
  const items: Action[] = [
    ...requests.map(b => { const p = projects.find(x => x.id === b.projectId); const who = people.find(x => x.id === b.personId); return { id: b.id, title: `${who?.name ?? 'Someone'} for ${p?.name ?? 'a project'}`, sub: `${b.role}, ${b.hoursPerWeek} hours a week from ${shortDay(b.start, today)}`, when: 'Requested', late: false, button: 'Review', to: `/resources?tab=Requests` }; }),
    ...unstaffed.map(p => ({ id: `u${p.id}`, title: `No ${p.unstaffedRole} booked for ${p.name}`, sub: p.client, when: p.start > today ? `Starts ${shortDay(p.start, today)}` : 'Started', late: p.start <= today, button: 'Book someone', to: `/resources?book=${p.id}` })),
    ...offAsks.map(t => ({ id: t.id, title: `${people.find(x => x.id === t.personId)?.name ?? 'Someone'} asked for time off`, sub: `${shortDay(t.start, today)} to ${shortDay(t.end, today)}${t.note ? `, ${t.note}` : ''}`, when: t.kind, late: false, button: 'Review', to: '/resources?tab=Time+off' })),
  ];
  return (
    <div className="columns">
      <section className="section"><h2>Waiting for you</h2>{items.length ? <ActionList items={items} first /> : <AllClear title="Nothing waiting" text="Booking requests, unstaffed projects and time off requests show here." />}</section>
      <section className="section"><h2>Booked for too many hours</h2>
        {over.length ? <ul className="box">{over.slice(0, 5).map(c => <li key={c.person.id + c.week}><Link className="milestone" to={`/resources?person=${c.person.id}`}><Avatar name={c.person.name} /><span className="grow"><span className="strong">{c.person.name}</span><br /><span className="small late">{c.booked} of {c.capacity} hours, week of {shortDay(c.week, today)}</span></span><Icon name="right" size={16} /></Link></li>)}</ul>
          : <p className="sub small">Nobody is booked for more hours than they have in the next 4 weeks.</p>}
      </section>
    </div>
  );
}

function TeamWeek() {
  const { me, projects, bookings, timeOff, today } = useStore();
  const mine = projects.filter(p => p.team.includes(me.name) && !['closed', 'cancelled'].includes(p.stage) && !p.archived);
  const blockers = mine.flatMap(p => p.blockers.filter(b => !b.clearedOn && b.owner === me.name).map(b => ({ p, b })));
  const week = mondayOf(today);
  const l = load(me, bookings, timeOff, week);
  return (
    <div className="columns">
      <div className="stack" style={{ gap: 32 }}>
        <section className="section"><h2>Blockers you can clear</h2>
          {blockers.length ? <ActionList first items={blockers.map(({ p, b }) => ({ id: b.id, title: b.what[0].toUpperCase() + b.what.slice(1), sub: `${p.name}, ${p.client}`, when: b.clearBy < today ? `${days(daysBetween(b.clearBy, today))} late` : `By ${shortDay(b.clearBy, today)}`, late: b.clearBy < today, button: 'Open', to: `/projects/${p.id}?open=blocker:${b.id}` }))} />
            : <AllClear title="Nothing is waiting on you" text="If someone names you to clear a blocker, it shows here." />}</section>
        <section className="section"><h2>Your projects</h2>
          {mine.length ? <ul className="box">{mine.map(p => <li key={p.id}><Link className="milestone" to={`/projects/${p.id}`}><span className="grow"><span className="strong">{p.name}</span><br /><span className="sub small">{p.client}{p.plannedEnd ? `, planned end ${longDay(p.plannedEnd, today)}` : ''}</span></span><Icon name="right" size={16} /></Link></li>)}</ul>
            : <p className="sub">When you are added to a project, it shows here.</p>}</section>
      </div>
      <section className="section"><h2>This week</h2>
        <p className={l.over ? 'late strong' : 'strong'}>{l.booked} of {l.capacity} hours booked</p>
        {l.daysOff > 0 && <p className="sub small">{days(l.daysOff)} off this week</p>}
        <ul className="stack" style={{ gap: 8 }}>{l.bookings.map(b => <li key={b.id} className="sub small">{projects.find(p => p.id === b.projectId)?.name ?? 'A project'}: {b.hoursPerWeek} hours as {b.role.toLowerCase()}</li>)}</ul>
        <Link className="link" to="/my-bookings">See all your bookings</Link>
      </section>
    </div>
  );
}
