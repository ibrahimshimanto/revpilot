import { useEffect, useLayoutEffect, useState } from 'react';
import { useStore } from '../data/store';
import { has, plansResources, seesFinancials } from '../lib/access';

interface Step { target: string; title: string; text: string }

/** Shown once to each new person; Settings can show it again. */
export const replayTour = () => dispatchEvent(new Event('revpilot-tour'));

export function Tour() {
  const { me, org } = useStore();
  const key = `revpilot-tour-${org.id}-${me.id}`;
  const [on, setOn] = useState(() => !localStorage.getItem(key));
  const [i, setI] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);

  const steps: Step[] = [
    { target: 'home', title: 'Home shows what needs you', text: has(me, 'Team member') && me.roles.length === 1 ? 'Your projects, the blockers you can clear and where you are booked this week.' : 'Anything late, due or blocked, most urgent first. Each item has one button that clears it.' },
    { target: 'projects', title: 'Every project in one list', text: 'Health, next step and the three end dates: the first one agreed, the planned one and the actual one.' },
    ...(plansResources(me) || has(me, 'Project manager') ? [{ target: 'resources', title: 'Resources', text: plansResources(me) ? 'Who is booked when, requests waiting for you, and anyone booked for more hours than they have.' : 'See who is free and ask for people for your projects.' }] : []),
    ...(seesFinancials(me) ? [{ target: 'financials', title: 'Financials', text: 'Invoices, late payments and the money expected in the coming months. Currencies are never added together.' }] : []),
    { target: 'search', title: 'Find anything', text: 'Search projects, clients and people from anywhere. The shortcut is Ctrl K, or ⌘ K on a Mac.' },
    { target: 'settings', title: 'Settings', text: 'Your details, dark mode and notifications. You can see this tour again from here.' },
  ];
  const step = steps[i];

  useEffect(() => {
    const replay = () => { setI(0); setOn(true); };
    addEventListener('revpilot-tour', replay);
    return () => removeEventListener('revpilot-tour', replay);
  }, []);
  const target = step?.target;
  useLayoutEffect(() => {
    if (!on || !target) return;
    const place = () => setBox(document.querySelector(`[data-tour="${target}"]`)?.getBoundingClientRect() ?? null);
    place();
    addEventListener('resize', place);
    return () => removeEventListener('resize', place);
  }, [on, target]);
  useEffect(() => {
    if (!on) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') finish(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  });

  if (!on || !step) return null;
  function finish() { localStorage.setItem(key, 'seen'); setOn(false); }
  const top = box ? Math.min(Math.max(box.top - 8, 16), innerHeight - 230) : innerHeight / 2 - 100;
  const left = box ? Math.min(box.right + 20, innerWidth - 360) : innerWidth / 2 - 170;

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {box && <div className="tour-spot" style={{ top: box.top - 4, left: box.left - 4, width: box.width + 8, height: box.height + 8 }} />}
      {!box && <div className="tour-dim" />}
      <div className="tour-card" style={{ top, left }}>
        <p className="sub small">Step {i + 1} of {steps.length}</p>
        <h2 id="tour-title" className="h-panel">{step.title}</h2>
        <p>{step.text}</p>
        <div className="between" style={{ marginTop: 8 }}>
          <button className="link" onClick={finish}>Skip the tour</button>
          <div className="row">
            {i > 0 && <button className="btn" onClick={() => setI(i - 1)}>Back</button>}
            <button className="btn primary" autoFocus onClick={() => (i === steps.length - 1 ? finish() : setI(i + 1))}>{i === steps.length - 1 ? 'Done' : 'Next'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
