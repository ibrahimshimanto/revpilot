import type { Project } from '../lib/types';
import { useStore } from '../data/store';
import { days, daysBetween, longDay, shortDay } from '../lib/dates';

/** Shows time, not progress: where the first end date, today and the current plan sit. */
export function Timeline({ p }: { p: Project }) {
  const { today } = useStore();
  const end = p.plannedEnd ?? p.originalEnd;
  const last = p.actualEnd ?? (today > end && p.stage === 'active' ? today : end);
  const total = Math.max(1, daysBetween(p.start, [end, last, p.originalEnd].sort().at(-1)!));
  const WIDTH = 78; // the space after this is for the end date that is not known yet
  const x = (d: string) => Math.min(WIDTH, Math.max(0, (daysBetween(p.start, d) / total) * WIDTH));
  const now = p.actualEnd ?? today;
  const moved = p.plannedEnd ? daysBetween(p.originalEnd, p.plannedEnd) : 0;
  const started = now > p.start;
  const gap = p.actualEnd && p.plannedEnd ? daysBetween(p.plannedEnd, p.actualEnd) : 0;

  const labels = [
    { at: x(p.originalEnd), name: 'Original end', date: p.originalEnd, show: true, note: '' },
    { at: x(today), name: 'Today', date: today, show: !p.actualEnd && started && p.stage !== 'paused', note: '' },
    { at: x(end), name: 'Planned end', date: p.plannedEnd, show: end !== p.originalEnd || !p.plannedEnd, note: moved > 0 ? `${days(moved)} later` : '' },
  ].filter(l => l.show).sort((a, b) => a.at - b.at);
  if (end === p.originalEnd && p.plannedEnd) labels.find(l => l.name === 'Original end')!.name = 'Original and planned end';
  // Keep labels from sitting on top of each other.
  const MIN = 12;
  labels.forEach((l, i) => { const min = i ? labels[i - 1].at + MIN : 10; if (l.at < min) l.at = min; });
  for (let i = labels.length - 1, max = 80; i >= 0; i--, max = labels[i + 1].at - MIN) if (labels[i].at > max) labels[i].at = max;

  return (
    <section className="timeline" aria-label="Project dates">
      <i className="track" style={{ left: 0, width: `${WIDTH}%` }} />
      {started && <i className="used" style={{ left: 0, width: `${Math.min(x(now), x(p.originalEnd))}%` }} />}
      {started && now > p.originalEnd && <i className="over" style={{ left: `${x(p.originalEnd)}%`, width: `${x(now) - x(p.originalEnd)}%` }} />}
      <i className="open" style={{ left: `${WIDTH + 1.5}%`, right: 18 }} />
      <i className="mark" style={{ left: `${x(p.originalEnd)}%` }} />
      {!p.actualEnd && started && p.stage !== 'paused' && <i className="now" style={{ left: `${x(today)}%` }} />}
      <i className={`end ${p.actualEnd ? 'done' : ''}`} />
      <div className="label first" style={{ left: 0 }}><span className="sub small">Start</span><div className="strong">{shortDay(p.start, today)}</div></div>
      {labels.map(l => <div className="label" key={l.name} style={{ left: `${l.at}%` }}><span className="sub small">{l.name}</span><div className="strong">{l.date ? shortDay(l.date, today) : 'To confirm'}{l.note && <div className="sub small" style={{ fontWeight: 400 }}>{l.note}</div>}</div></div>)}
      <div className="label last"><span className="sub small">Actual end</span><div className="strong">{p.actualEnd ? shortDay(p.actualEnd, today) : <><span aria-hidden="true">–</span><span className="sr">Not finished</span></>}{gap > 0 && <div className="sub small" style={{ fontWeight: 400 }}>{days(gap)} later</div>}</div></div>
      <span className="sr">Started {longDay(p.start, today)}.</span>
    </section>
  );
}
