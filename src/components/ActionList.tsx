import { Link, useNavigate } from 'react-router-dom';

export interface Action { id: string; title: string; sub: string; when: string; late: boolean; button: string; to: string }

export function ActionList({ items, first }: { items: Action[]; first?: boolean }) {
  const go = useNavigate();
  return (
    <ul className="box">
      {items.map((a, i) => (
        <li className="action" key={a.id}>
          <div className="grow"><Link className="title strong" to={a.to}>{a.title}</Link><p className="sub small">{a.sub}</p></div>
          <span className={`small ${a.late ? 'late' : 'sub'}`}>{a.when}</span>
          <button className={`btn ${first && i === 0 ? 'primary' : ''}`} onClick={() => go(a.to)} aria-label={`${a.button}: ${a.title}, ${a.sub}`}>{a.button}</button>
        </li>
      ))}
    </ul>
  );
}
