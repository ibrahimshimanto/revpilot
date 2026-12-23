import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../data/store';
import { canRecordMoney, canSeeAmounts } from '../lib/access';
import { days, shortDay } from '../lib/dates';
import { money } from '../lib/money';
import { addMonths, collectedIn, entries, forecast, invoices, monthName, monthOf, portfolio, type InvoiceRow, type Money } from '../lib/finance';
import { download, toCsv } from '../lib/csv';
import { InvoicePanel } from '../components/manage';
import { Tabs } from '../components/ui';
import { Icon } from '../components/icons';

type Tab = 'Invoices' | 'Late' | 'Profit and loss';
const show = (m: Money) => entries(m).map(([c, n]) => money(n, c)).join(' and ') || money(0);

export function Financials() {
  const { me, projects, today, notify } = useStore();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'Invoices';
  const mine = projects.filter(p => canSeeAmounts(me, p));
  const rows = invoices(mine, today);
  const late = rows.filter(r => r.state === 'Late');
  const [pid, mid] = (params.get('invoice') ?? '').split(':');
  const target = mine.find(p => p.id === pid), m = target?.milestones.find(x => x.id === mid);
  const set = (k: string, v: string) => { const n = new URLSearchParams(params); v ? n.set(k, v) : n.delete(k); setParams(n, { replace: true }); };

  function exportCsv() {
    const list = tab === 'Late' ? late : rows;
    download(`invoices-${today}.csv`, toCsv([['Project', 'Client', 'Milestone', 'State', 'Currency', 'Amount', 'Paid', 'Owed', 'Invoice sent', 'Payment due', 'Days late'],
      ...list.map(r => [r.p.name, r.p.client, r.m.name, r.state, r.p.currency, r.m.amount, r.paid, r.owed, r.m.invoice?.sentOn ?? '', r.m.invoice?.dueOn ?? '', r.daysLate || ''])]));
    notify(`${list.length} ${list.length === 1 ? 'row' : 'rows'} exported`);
  }

  return (
    <div className={`surface ${m ? 'with-panel' : ''}`}><div className="page" style={{ gap: 20, paddingTop: 32 }}>
      <div className="between wrap"><h1>Financials</h1>{tab !== 'Profit and loss' && <button className="btn" onClick={exportCsv} disabled={!rows.length}><Icon name="upload" size={16} />Export</button>}</div>
      <Tabs label="Financials" value={tab} onChange={t => set('tab', t === 'Invoices' ? '' : t)} items={[{ id: 'Invoices', count: rows.filter(r => r.state !== 'Paid').length }, { id: 'Late', count: late.length }, { id: 'Profit and loss' }]} />
      {!mine.length ? <p className="sub">You can see amounts for no projects yet.</p>
        : tab === 'Profit and loss' ? <ProfitAndLoss />
        : <InvoiceTable rows={tab === 'Late' ? late : rows} onRecord={r => set('invoice', `${r.p.id}:${r.m.id}`)} emptyText={tab === 'Late' ? 'No payments are late.' : 'No milestones with amounts yet.'} />}
    </div>
    {m && target && <InvoicePanel p={target} m={m} onClose={() => set('invoice', '')} />}
    </div>
  );
}

function InvoiceTable({ rows, onRecord, emptyText }: { rows: InvoiceRow[]; onRecord: (r: InvoiceRow) => void; emptyText: string }) {
  const { me, today } = useStore();
  if (!rows.length) return <div className="empty"><h2 className="h-panel">{emptyText}</h2></div>;
  return (
    <div className="table-wrap"><table>
      <thead><tr><th>Milestone</th><th>Where it stands</th><th>Invoice sent</th><th>Payment due</th><th className="right">Amount</th><th className="right">Owed</th><th><span className="sr">Action</span></th></tr></thead>
      <tbody>{rows.map(r => (
        <tr key={r.p.id + r.m.id}>
          <td><Link className="strong" to={`/projects/${r.p.id}?open=milestone:${r.m.id}`}>{r.m.name}</Link><br /><span className="sub small">{r.p.name}, {r.p.client}</span></td>
          <td><span className="badge" data-state={r.state}>{r.state === 'Late' ? `${days(r.daysLate)} late` : r.state === 'Not yet' ? 'Not approved yet' : r.state === 'Not sent' ? 'Approved, not invoiced' : r.state === 'Due' ? 'Invoice sent' : 'Paid'}</span></td>
          <td className="sub">{r.m.invoice?.sentOn ? shortDay(r.m.invoice.sentOn, today) : '–'}</td>
          <td className={r.state === 'Late' ? 'late' : 'sub'}>{r.m.invoice?.dueOn ? shortDay(r.m.invoice.dueOn, today) : '–'}</td>
          <td className="right num">{money(r.m.amount, r.p.currency)}</td>
          <td className={`right num ${r.state === 'Late' ? 'late strong' : ''}`}>{r.owed ? money(r.owed, r.p.currency) : '–'}</td>
          <td className="right" style={{ position: 'relative', zIndex: 1 }}>{r.state === 'Not sent' && canRecordMoney(me, r.p) && <button className="btn" onClick={() => onRecord(r)}>Record invoice</button>}</td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

function ProfitAndLoss() {
  const { me, projects, today } = useStore();
  const mine = projects.filter(p => canSeeAmounts(me, p));
  const totals = portfolio(mine);
  const month = monthOf(today);
  const past = Array.from({ length: 6 }, (_, i) => addMonths(month, i - 5)).map(m => ({ month: m, money: collectedIn(mine, m) }));
  const ahead = forecast(mine, today, 5);
  const currencies = [...new Set(mine.map(p => p.currency))].sort();
  const Bars = ({ list, label, note }: { list: { month: string; money: Money }[]; label: string; note: string }) => (
    <section className="section"><h2>{label}</h2><p className="sub small">{note}</p>
      {currencies.map(c => {
        const max = Math.max(1, ...list.map(x => x.money.get(c) ?? 0));
        return (
          <table key={c} className="bars" aria-label={`${label}, ${c}`}>
            {currencies.length > 1 && <caption className="sub small">{c}</caption>}
            <tbody>{list.map(x => { const n = x.money.get(c) ?? 0; return (
              <tr key={x.month}><th scope="row">{monthName(x.month, today)}{x.month === month ? ' (this month)' : ''}</th><td><span className="bar-fill" style={{ width: `${(n / max) * 100}%` }} /></td><td className="right num strong">{money(n, c)}</td></tr>
            ); })}</tbody>
          </table>
        );
      })}
    </section>
  );
  return (
    <div className="stack" style={{ gap: 36 }}>
      <div className="tiles">
        <div className="tile"><span className="sub small">Project value</span><span className="tile-num num">{show(totals.value)}</span></div>
        <div className="tile"><span className="sub small">Collected</span><span className="tile-num num">{show(totals.collected)}</span></div>
        <div className="tile"><span className="sub small">Remaining</span><span className="tile-num num">{show(totals.remaining)}</span></div>
      </div>
      <p className="sub small">Across {mine.length} projects you can see. Each currency is counted on its own and never added together. There are no costs here: this is money in.</p>
      <div className="grid2" style={{ gap: 48, alignItems: 'start' }}>
        <Bars list={past} label="Collected each month" note="Payments recorded, by the day they arrived." />
        <Bars list={ahead} label="Expected in the coming months" note="What is still owed, by invoice due date, otherwise milestone due date, and no later than the planned end. Late money counts as this month." />
      </div>
    </div>
  );
}
