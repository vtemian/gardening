import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import {
  Activity, ArrowLeft, ArrowRight, ArrowUpRight, CheckCircle2, CircleAlert, Clock3,
  Globe2, History, Pause, Pencil, Play, Plus, Radio, Trash2,
} from 'lucide-react';
import { api, message, useApi } from './api';
import type { Incident, Interval, Monitor, MonitorDetail, MonitorInput, PublicIncident, PublicStatus, Status } from './api';
import './styles.css';

const labels: Record<Status, string> = {
  up: 'Operational', down: 'Down', pending: 'Awaiting check', paused: 'Paused',
};

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const formatDate = (date: string) => dateFormat.format(new Date(date));

function Badge({ status }: { status: Status }) {
  return <span className={`badge ${status}`}><i />{labels[status]}</span>;
}

function Panel({ title, icon, children, aside }: {
  title: string; icon: ReactNode; children: ReactNode; aside?: ReactNode;
}) {
  return <section className="panel">
    <header className="panel-heading"><h2>{icon}{title}</h2>{aside}</header>
    {children}
  </section>;
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

function Feedback({ error, loading }: { error?: string; loading?: boolean }) {
  if (error) return <p className="feedback error" role="alert">{error}</p>;
  return loading ? <p className="feedback" role="status">Loading…</p> : null;
}

function IncidentList({ incidents, empty }: { incidents: (Incident | PublicIncident)[]; empty: string }) {
  if (!incidents.length) return <Empty>{empty}</Empty>;
  return <ul className="rows">{incidents.map(incident => <li key={incident.id} className="incident">
    <div className={`row-icon ${incident.resolved_at ? 'resolved' : 'ongoing'}`}>
      {incident.resolved_at ? <CheckCircle2 size={19} /> : <CircleAlert size={19} />}
    </div>
    <div className="row-content">
      <strong>{'monitor_name' in incident ? incident.monitor_name : 'Service outage'}</strong>
      <span>Opened {formatDate(incident.opened_at)}</span>
      {incident.resolved_at && <span>Resolved {formatDate(incident.resolved_at)}</span>}
    </div>
    <span className={`badge ${incident.resolved_at ? 'up' : 'down'}`}><i />
      {incident.resolved_at ? 'Resolved' : 'Open'}
    </span>
  </li>)}</ul>;
}

function PublicPage() {
  const { data, error } = useApi<PublicStatus>('/status');
  const banner = {
    operational: { title: 'All systems operational', detail: 'All active monitors are responding normally.', icon: CheckCircle2 },
    disrupted: { title: 'Service disruption', detail: 'At least one active monitor is down.', icon: CircleAlert },
    pending: { title: 'Waiting for monitoring data', detail: 'Status will update as active monitors are checked.', icon: Clock3 },
  };
  const current = data ? banner[data.overall] : null;
  return <>
    <div className="intro"><h1>Service status</h1><p>Live availability and incident history.</p></div>
    <Feedback error={error} loading={!data} />
    {data && current && <>
      <section className={`banner ${data.overall}`} aria-live="polite">
        <div className="banner-icon"><current.icon size={27} /></div>
        <div><h2>{current.title}</h2><p>{current.detail}</p></div>
      </section>
      <Panel title="Monitors" icon={<Globe2 size={19} />} aside={<span className="muted">Last 24 hours</span>}>
        {data.monitors.length ? <ul className="rows">
          {data.monitors.map((monitor, index) => <li key={index} className="public-monitor">
            <div className="row-content"><strong>{monitor.name}</strong><Badge status={monitor.status} /></div>
            <div className="uptime"><strong>{monitor.uptime_24h === null ? 'No checks' : `${monitor.uptime_24h.toFixed(2)}%`}</strong>
              <span>24h uptime</span>
            </div>
          </li>)}
        </ul> : <Empty>No monitors have been added.</Empty>}
      </Panel>
      <Panel title="Open incidents" icon={<Radio size={19} />}>
        <IncidentList incidents={data.open_incidents} empty="No open incidents." />
      </Panel>
      <Panel title="Incident history" icon={<History size={19} />} aside={<span className="muted">Last 7 days</span>}>
        <IncidentList incidents={data.recent_incidents} empty="No incidents in the last 7 days." />
      </Panel>
    </>}
  </>;
}

function MonitorForm({ monitor, onSave, onCancel }: {
  monitor?: Monitor; onSave: (payload: MonitorInput) => Promise<void>; onCancel: () => void;
}) {
  const [name, setName] = useState(monitor?.name ?? '');
  const [url, setUrl] = useState(monitor?.url ?? '');
  const [interval, setInterval] = useState<Interval>(monitor?.interval_minutes ?? 1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  async function save(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    setSaving(true);
    try {
      await onSave({ name, url, interval_minutes: interval });
    } catch (error) {
      setError(message(error));
      setSaving(false);
    }
  }
  return <Panel title={monitor ? 'Edit monitor' : 'New monitor'} icon={<Activity size={19} />}>
    <form onSubmit={save}>
      <label>Monitor name<input autoFocus required maxLength={120} value={name} onChange={event => setName(event.target.value)} placeholder="Website" /></label>
      <label>URL<input required type="url" maxLength={2083} value={url} onChange={event => setUrl(event.target.value)} placeholder="https://example.com" /></label>
      <label>Check interval<select value={interval} onChange={event => setInterval(Number(event.target.value) as Interval)}>
        <option value={1}>Every minute</option><option value={5}>Every 5 minutes</option><option value={15}>Every 15 minutes</option>
      </select></label>
      <Feedback error={error} />
      <div className="actions">
        <button className="button primary" disabled={saving}>{saving ? 'Saving…' : monitor ? 'Save changes' : 'Add monitor'}</button>
        <button className="button" type="button" onClick={onCancel} disabled={saving}>Cancel</button>
      </div>
    </form>
  </Panel>;
}

function AdminPage() {
  const [adding, setAdding] = useState(false);
  const { data, error } = useApi<Monitor[]>('/monitors');
  const navigate = useNavigate();
  return <>
    <div className="intro split"><div><h1>Monitors</h1><p>Manage your endpoints and check intervals.</p></div>
      {!adding && <button className="button primary" onClick={() => setAdding(true)}><Plus size={18} /> Add monitor</button>}
    </div>
    {adding && <MonitorForm onCancel={() => setAdding(false)} onSave={async payload => {
      const monitor = await api<Monitor>('/monitors', { method: 'POST', body: JSON.stringify(payload) });
      navigate(`/admin/monitors/${monitor.id}`);
    }} />}
    <Feedback error={error} loading={!data} />
    {data && <Panel title="All monitors" icon={<Activity size={19} />} aside={<span className="muted">{data.length} total</span>}>
      {data.length ? <ul className="rows">{data.map(monitor => <li key={monitor.id}>
        <Link className="monitor-link" to={`/admin/monitors/${monitor.id}`}>
          <div className="row-content"><strong>{monitor.name}</strong><span>{monitor.url}</span></div>
          <Badge status={monitor.status} /><ArrowRight size={17} className="row-arrow" />
        </Link>
      </li>)}</ul> : <Empty>Add a monitor to start tracking availability.</Empty>}
    </Panel>}
  </>;
}

function DetailPage() {
  const { id } = useParams();
  const { data, error, refresh } = useApi<MonitorDetail>(`/monitors/${id}`);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [working, setWorking] = useState(false);
  const [actionError, setActionError] = useState<string>();
  const navigate = useNavigate();

  async function act(action: () => Promise<void>) {
    setWorking(true);
    setActionError(undefined);
    try {
      await action();
    } catch (error) {
      setActionError(message(error));
    } finally {
      setWorking(false);
    }
  }

  return <>
    <Link className="back" to="/admin"><ArrowLeft size={16} /> All monitors</Link>
    <Feedback error={error} loading={!data} />
    {data && <>
      <div className="intro detail">
        <div className="title-with-status"><h1>{data.name}</h1><Badge status={data.status} /></div>
        <p className="endpoint">{data.url} <span>·</span> Every {data.interval_minutes} min</p>
        <div className="actions">
          <button className="button" disabled={working || editing || confirming} onClick={() => setEditing(true)}><Pencil size={16} /> Edit</button>
          <button className="button" disabled={working || editing || confirming} onClick={() => void act(async () => {
            await api(`/monitors/${id}/activity`, { method: 'PATCH', body: JSON.stringify({ active: !data.active }) });
            refresh();
          })}>{data.active ? <Pause size={16} /> : <Play size={16} />}{data.active ? 'Pause' : 'Resume'}</button>
          <button className="button danger" disabled={working || editing || confirming} onClick={() => setConfirming(true)}><Trash2 size={16} /> Delete</button>
        </div>
      </div>
      <Feedback error={actionError} />
      {confirming && <Panel title="Delete monitor?" icon={<Trash2 size={19} />}>
        <div className="confirm"><p>This permanently deletes the monitor and its check and incident history.</p>
          <div className="actions"><button className="button destructive" disabled={working} onClick={() => void act(async () => {
            await api(`/monitors/${id}`, { method: 'DELETE' });
            navigate('/admin');
          })}>Delete monitor</button>
          <button className="button" disabled={working} onClick={() => setConfirming(false)}>Cancel</button></div>
        </div>
      </Panel>}
      {editing && <MonitorForm key={id} monitor={data} onCancel={() => setEditing(false)} onSave={async payload => {
        await api(`/monitors/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        setEditing(false);
        refresh();
      }} />}
      <Panel title="Recent checks" icon={<Activity size={19} />} aside={<span className="muted">Latest 50</span>}>
        {data.checks.length ? <div className="table-scroll"><table>
          <thead><tr><th>Checked at</th><th>Result</th><th>HTTP status</th><th>Response time</th></tr></thead>
          <tbody>{data.checks.map(check => <tr key={check.id}>
            <td>{formatDate(check.checked_at)}</td><td><span className={`badge ${check.passed ? 'up' : 'down'}`}><i />{check.passed ? 'Passed' : 'Failed'}</span></td>
            <td>{check.status_code ?? 'No response'}</td><td>{check.response_time_ms} ms</td>
          </tr>)}</tbody>
        </table></div> : <Empty>No checks recorded yet.</Empty>}
      </Panel>
      <Panel title="Incident history" icon={<History size={19} />}>
        <IncidentList incidents={data.incidents} empty="No incidents recorded." />
      </Panel>
    </>}
  </>;
}

function App() {
  return <BrowserRouter>
    <header className="site-header">
      <div className="site-inner">
        <Link to="/" className="brand"><span><Activity size={22} /></span>Uptime</Link>
        <nav aria-label="Main navigation"><NavLink to="/" end>Status</NavLink><NavLink to="/admin">Admin <ArrowUpRight size={14} /></NavLink></nav>
      </div>
    </header>
    <main className="shell"><Routes>
      <Route path="/" element={<PublicPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/admin/monitors/:id" element={<DetailPage />} />
      <Route path="*" element={<><h1>Page not found</h1><Link className="back" to="/">Go to service status</Link></>} />
    </Routes></main>
  </BrowserRouter>;
}

createRoot(document.getElementById('root')!).render(<App />);
