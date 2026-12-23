import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../data/store';
import { shortDay } from '../lib/dates';
import { load, weeks } from '../lib/resources';
import { TimeOffPanel } from './Resources';

export function MyBookings() {
  const { me, bookings, timeOff, projects, today, remove } = useStore();
  const [asking, setAsking] = useState(false);
  const mine = bookings.filter(b => b.personId === me.id && b.status !== 'declined' && b.end >= today).sort((a, b) => a.start.localeCompare(b.start));
  const off = timeOff.filter(t => t.personId === me.id && t.end >= today).sort((a, b) => a.start.localeCompare(b.start));
  const list = weeks(today, 6);
  return (
    <div className={`surface ${asking ? 'with-panel' : ''}`}><div className="page" style={{ gap: 28, paddingTop: 32 }}>
      <div className="between wrap"><h1>My bookings</h1><button className="btn" onClick={() => setAsking(true)}>Ask for time off</button></div>
      <section className="section"><h2>Next 6 weeks</h2>
        <div className="weeks">{list.map(w => { const l = load(me, bookings, timeOff, w); return (
          <div key={w} className={`week ${l.over ? 'over' : ''}`}><span className="sub small">Week of {shortDay(w, today)}</span><span className="strong num">{l.booked} of {l.capacity} h</span>{l.daysOff > 0 && <span className="sub small">{l.daysOff} {l.daysOff === 1 ? 'day' : 'days'} off</span>}{l.over && <span className="small late">More than you have</span>}</div>
        ); })}</div>
      </section>
      <section className="section"><h2>Projects you are booked on</h2>
        {mine.length ? <ul className="box">{mine.map(b => { const p = projects.find(x => x.id === b.projectId); return (
          <li key={b.id} className="milestone"><span className="grow">{p ? <Link className="strong" to={`/projects/${p.id}`}>{p.name}</Link> : <span className="strong">A project you can't open</span>}<br /><span className="sub small">{b.role}, {b.hoursPerWeek} hours a week, {shortDay(b.start, today)} to {shortDay(b.end, today)}</span></span>{b.status === 'requested' && <span className="badge">Requested</span>}</li>
        ); })}</ul> : <p className="sub">You are not booked on any project from today on.</p>}
      </section>
      <section className="section"><h2>Time off</h2>
        {off.length ? <ul className="box">{off.map(t => <li key={t.id} className="milestone"><span className="grow"><span className="strong">{t.kind}</span><br /><span className="sub small">{shortDay(t.start, today)}{t.end !== t.start ? ` to ${shortDay(t.end, today)}` : ''}{t.note ? `, ${t.note}` : ''}</span></span>
          <span className={`small ${t.status === 'requested' ? '' : 'sub'}`}>{t.status === 'requested' ? 'Waiting for approval' : t.status === 'approved' ? 'Approved' : 'Declined'}</span>
          {t.status === 'requested' && <button className="link" onClick={() => void remove('timeOff', t.id, 'Time off request withdrawn')}>Withdraw</button>}</li>)}</ul>
          : <p className="sub">No time off booked.</p>}
      </section>
    </div>{asking && <TimeOffPanel mine onClose={() => setAsking(false)} />}</div>
  );
}
