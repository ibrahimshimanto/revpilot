import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../data/store';
import { actions } from '../lib/lists';
import { Icon } from './icons';

const ago = (iso: string) => {
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000);
  return mins < 60 ? `${Math.max(mins, 1)} min ago` : mins < 1440 ? `${Math.round(mins / 60)} h ago` : `${Math.round(mins / 1440)} d ago`;
};

export function Bell() {
  const { me, projects, notices, today, put, mode } = useStore();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const go = useNavigate();
  const mine = notices.filter(n => n.personId === me.id);
  const unread = mine.filter(n => !n.read);
  const due = actions(projects.filter(p => !['closed', 'cancelled'].includes(p.stage) && !p.archived && (p.managerId === me.id || p.team.includes(me.name))), today).filter(a => a.due <= today);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('mousedown', away); addEventListener('keydown', esc);
    return () => { removeEventListener('mousedown', away); removeEventListener('keydown', esc); };
  }, [open]);

  const count = unread.length + (due.length ? 1 : 0);
  const readAll = () => { for (const n of unread) void put('notice', { ...n, read: true }, '', false); };
  return (
    <div className="menu" ref={box}>
      <button className="icon-btn bell" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)} aria-label={count ? `Notifications, ${count} new` : 'Notifications'}>
        <Icon name="bell" />{count > 0 && <span className="bell-count" aria-hidden="true">{count > 9 ? '9+' : count}</span>}
      </button>
      {open && <div className="popover bell-pop" role="region" aria-label="Notifications">
        <div className="between" style={{ padding: '6px 8px 10px' }}><h2>Notifications</h2>{unread.length > 0 && <button className="link" onClick={readAll}>Mark all as read</button>}</div>
        {due.length > 0 && <Link className="notice unread" to="/" onClick={() => setOpen(false)}><Icon name="alert" size={16} className="risk" /><span className="grow"><span className="strong">{due.length} {due.length === 1 ? 'thing needs' : 'things need'} you today</span><br /><span className="sub small">{due[0].title}</span></span></Link>}
        {mine.slice(0, 8).map(n => <button key={n.id} className={`notice ${n.read ? '' : 'unread'}`} onClick={() => { if (!n.read) void put('notice', { ...n, read: true }, '', false); setOpen(false); go(n.to); }}>
          <i className="dot" aria-hidden="true" style={{ background: n.read ? 'transparent' : 'var(--accent-default)' }} /><span className="grow"><span>{n.text}</span><br /><span className="sub small">{ago(n.on)}{!n.read && <span className="sr">, not read</span>}</span></span>
        </button>)}
        {!mine.length && !due.length && <p className="sub small" style={{ padding: '8px 8px 12px' }}>Nothing new. Approvals, bookings and changes to your projects show here.</p>}
        {mode !== 'db' && mine.length === 0 && due.length > 0 && <p className="sub small" style={{ padding: '4px 8px 8px' }}>Messages from colleagues show here too.</p>}
      </div>}
    </div>
  );
}
