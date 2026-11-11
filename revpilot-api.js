;(function(){const STATUSES = ['Not Started', 'In Progress', 'Awaiting Client Approval', 'On Hold', 'Completed — Payment Pending', 'Closed — Fully Paid', 'Cancelled'];
const CURRENCIES = ['USD', 'BDT', 'EUR', 'GBP', 'AED', 'SAR', 'CAD', 'AUD', 'SGD', 'INR', 'PKR', 'JPY', 'CNY', 'CHF', 'NZD', 'QAR', 'KWD', 'BHD'];
const PMS = ['Ibrahim Khalil', 'Tasnia Latif', 'Sirajum Munira', 'Istiak Remon'];
const SOURCES = ['Inbound', 'Outbound', 'Partnership', 'Upsell', 'PM Upsell', 'Dribbble', 'National', 'Upwork', 'Behance'];
const PLATFORMS = ['Website', 'Mobile App', 'Web App', 'SaaS Product', 'Dashboard', 'E-commerce', 'Enterprise Portal', 'Other'];
const SCOPES = ['Design', 'UI/UX', 'Development', 'Branding', 'Animation', 'Website', 'UX Research', 'Copywriting', 'DevOps', 'SEO', 'Maintenance', 'Other'];
const PEOPLE = ['Asib Uz Zaman', 'Md. Shamsul Alam', 'Md. Arfan Uddin', 'Md. Bassam Abdullah', 'Aslam Uddin', 'Maksuder Rahman', 'Sujan Saha'];
const KAMS = ['Atique Faisal', 'Fahim Ahmed Chowdhury', 'Mehedi Hasan Ifti', 'Noushin Mahjabin'];
const SOP = [
    { stage: 'Onboarding', name: 'Pre-Handoff Validation', items: ['Receive and review project estimation file from Sales/BA', 'Receive and review signed client agreement / contract', 'Review internal marketplace agreement, including commercial terms', 'Review scope, deliverables, assumptions, and exclusions', 'Review project budget and estimated hours', 'Verify payment milestones'] },
    { stage: 'Onboarding', name: 'Project Handoff', items: ['Attend internal Unwrap Call with Sales and BA', 'Clarify questions, dependencies, and client expectations', 'Identify project risks and escalation points'] },
    { stage: 'Onboarding', name: 'Project Setup', items: ['Update master project tracker', 'Allocate resources and confirm availability', 'Re-estimate project hours', 'Share revised estimate with management for approval, if applicable', 'Create ClickUp board', 'Prepare Timeline Charter: resources, timeline, milestones, dependencies, deliverables'] },
    { stage: 'Delivery', name: 'Execution & Monitoring', items: ['Maintain regular status updates in ClickUp', 'Track timeline, scope, and resource utilization', 'Maintain project observations and notes'] },
    { stage: 'Delivery', name: 'Client Communication & Approval', items: ['Receive milestone approvals by email (track each milestone below)', 'Document and approve scope changes and requests', 'Maintain approvals and communications in the email thread'] },
    { stage: 'Delivery', name: 'Quality & Governance', items: ['Confirm Project Lead quality review before each delivery', 'Verify deliverables against approved scope', 'Update trackers and management reports regularly', 'Escalate budget, timeline, or scope deviations'] },
    { stage: 'Closure', name: 'Final Delivery', items: ['Deliver final files/assets and arrange closure meeting', 'Receive formal final acceptance by email', 'Confirm billing/payment status with Finance', 'Request video testimonial or alternative Clutch testimonial'] },
    { stage: 'Closure', name: 'Project Closure', items: ['Prepare Closure Report: overview, timeline, challenges, solutions, learnings, feedback, budget, recommendations, executive summary', 'Conduct internal retrospective within seven days of completion', 'Document retrospective findings and actions', 'Update project status across internal systems'] },
    { stage: 'Improvement', name: 'Continuous Improvement', items: ['Document process improvements', 'Identify upsell / cross-sell opportunities', 'Update team knowledge base'] },
];
const DOCUMENT_KINDS = ['Closure report', 'Retrospective report', 'Project understanding', 'Case study', 'Loom walkthrough', 'Supporting document'];
const REPORT_CHECKS = { '7-0': 'Closure report', '7-1': 'Retrospective report', '7-2': 'Retrospective report' };
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const FILE_EXTENSIONS = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'txt', 'md', 'png', 'jpg', 'jpeg'];
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
function addDays(d, n) { return new Date(Date.parse(d + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10); }
function days(a, b) { return Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 86400000); }
function blank() { return { id: crypto.randomUUID(), code: '', name: '', type: 'Client', source: '', parent: '', upsellRole: '', upsellPerson: '', platforms: [], scopes: [], pm: PMS[0], lead: '', kam: '', start: today(), end: '', estimate: '', reestimate: '', clickup: '', drive: '', client: '', company: '', email: '', phone: '', country: '', industry: '', currency: 'USD', value: '', upfront: '', status: 'In Progress', completed: '', closed: '', approval: '', holdReason: '', reviewDate: '', cancelReason: '', cancelRef: '', milestones: [], team: [], checks: {}, actions: [], history: [], documents: [], sample: false, archived: false }; }
const money = (n, currency = 'USD') => new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'code' }).format(Number(n) || 0);
function finance(p) { const cleared = Number(p.upfront || 0) + p.milestones.filter(m => m.invoice === 'Paid').reduce((s, m) => s + m.amount, 0); return { cleared, remaining: p.value === '' ? null : Math.max(0, Number(p.value) - cleared) }; }
function reportEvidence(p, kind) { return (p.documents || []).filter(d => d.kind === kind && d.fileId && d.fileName).at(-1); }
function checkComplete(p, key) { return !!p.checks[key]?.done && (!REPORT_CHECKS[key] || (!!p.completed && !!reportEvidence(p, REPORT_CHECKS[key]))); }
function normalizeReportChecks(p) { const checks = { ...p.checks }; for (const key of Object.keys(REPORT_CHECKS))
    if (checks[key] && (checks[key].na || checks[key].done && !checkComplete(p, key)))
        checks[key] = { ...checks[key], done: false, na: false }; return { ...p, checks }; }
function closureDue(p) { return p.completed ? addDays(p.completed, 7) : ''; }
function sopProgress(p) { const ids = SOP.slice(0, 8).flatMap((g, i) => g.items.map((_, j) => `${i}-${j}`)); const applicable = ids.filter(k => !p.checks[k]?.na); return { done: applicable.filter(k => checkComplete(p, k)).length, total: applicable.length }; }
function alerts(p) {
    if (p.archived || p.status === 'Cancelled')
        return [];
    const t = today(), a = [];
    if (p.status === 'On Hold') {
        if (!p.reviewDate || p.reviewDate <= t)
            a.push({ title: 'Review on-hold project', type: 'hold', due: p.reviewDate });
        return a;
    }
    if (!p.completed && p.end && p.end < t)
        a.push({ title: 'Planned delivery date passed', type: 'delivery', due: p.end });
    for (const m of p.milestones) {
        if (m.delivery === 'Awaiting Client Approval' && m.due && m.due < t)
            a.push({ title: `Approval overdue · ${m.title}`, type: 'approval', due: m.due });
        else if (m.delivery !== 'Approved' && m.due && m.due < t)
            a.push({ title: `Milestone overdue · ${m.title}`, type: 'delivery', due: m.due });
    }
    if (['In Progress', 'Awaiting Client Approval'].includes(p.status)) {
        const n = SOP.slice(0, 3).flatMap((g, i) => g.items.map((_, j) => `${i}-${j}`)).filter(k => !p.checks[k]?.done && !p.checks[k]?.na).length;
        if (n)
            a.push({ title: `${n} onboarding checks outstanding`, type: 'setup', due: p.start });
    }
    for (const x of p.actions)
        if (!x.done && x.due && x.due <= t)
            a.push({ title: x.title, type: 'action', due: x.due });
    if (p.completed) {
        const due = addDays(p.completed, 7);
        for (const [key, title] of [['7-0', 'Complete closure report'], ['7-1', 'Complete retrospective']])
            if (!checkComplete(p, key))
                a.push({ title, type: due < t ? 'overdue' : 'closure', due });
    }
    return a;
}
function health(p) { if (p.status === 'Cancelled')
    return { label: 'Cancelled', tone: 'gray' }; if (p.status === 'On Hold')
    return { label: 'On hold', tone: 'gray' }; if (p.completed)
    return { label: 'Completed', tone: 'green' }; const a = alerts(p); if (a.some(x => x.type === 'delivery' || x.type === 'approval'))
    return { label: 'Off track', tone: 'red' }; if (a.length)
    return { label: 'Needs attention', tone: 'amber' }; return { label: 'On track', tone: 'green' }; }
function importDuplicate(p, all) { const normal = (s) => s.trim().toLowerCase().replace(/[_\-]+/g, ' ').replace(/\s+/g, ' '), ref = (s) => normal(s).replace(/^p\s*(\d+)$/, 'p$1'); return all.some(x => x.id !== p.id && ((p.importRef && [x.importRef || '', x.code].some(v => ref(v) === ref(p.importRef))) || (normal(x.name) === normal(p.name) && normal(x.company || x.client) === normal(p.company || p.client)))); }
function validate(p, all = []) {
    const e = {};
    if (p.importRef !== undefined && (typeof p.importRef !== 'string' || p.importRef.length > 200))
        e.importRef = 'Original ID must be at most 200 characters.';
    if (p.currency !== undefined && !CURRENCIES.includes(p.currency))
        e.currency = 'Choose a supported currency.';
    if (!p.name.trim())
        e.name = 'Enter a project name.';
    if (!p.source)
        e.source = 'Select a sales source.';
    if (!p.platforms.length)
        e.platforms = 'Choose at least one platform.';
    if (!p.pm)
        e.pm = 'Assign a project manager.';
    if (!p.start)
        e.start = 'Enter the actual start date.';
    if (!p.end)
        e.end = 'Enter a planned end date.';
    if (p.end && p.start && p.end < p.start)
        e.end = 'Planned end cannot be before the start.';
    if (p.source.includes('Upsell')) {
        if (!p.parent)
            e.parent = 'Select the original project.';
        if (p.parent === p.id)
            e.parent = 'A project cannot be its own parent.';
        if (!p.upsellRole || !p.upsellPerson)
            e.upsellPerson = 'Select the role and individual responsible.';
        if (!p.name.endsWith(' (Upsell)'))
            e.name = 'Upsell projects must retain the (Upsell) suffix.';
        let node = all.find(x => x.id === p.parent), seen = new Set([p.id]);
        while (node) {
            if (seen.has(node.id)) {
                e.parent = 'This parent would create a circular relationship.';
                break;
            }
            seen.add(node.id);
            if (node.parent === p.id) {
                e.parent = 'This parent would create a circular relationship.';
                break;
            }
            node = all.find(x => x.id === node.parent);
        }
    }
    if (!STATUSES.includes(p.status))
        e.status = 'Choose a valid status.';
    for (const k of ['value', 'upfront', 'estimate', 'reestimate'])
        if (p[k] !== '' && (!Number.isFinite(Number(p[k])) || Number(p[k]) < 0))
            e[k] = 'Enter a non-negative number.';
    if (p.value !== '' && Number(p.upfront || 0) + p.milestones.reduce((s, m) => s + m.amount, 0) > Number(p.value) + .005)
        e.value = 'Upfront plus payment milestones exceeds total value.';
    for (const k of ['clickup', 'drive'])
        if (p[k])
            try {
                if (!['http:', 'https:'].includes(new URL(p[k]).protocol))
                    throw 0;
            }
            catch {
                e[k] = 'Use a valid https:// or http:// URL.';
            }
    if (p.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email))
        e.email = 'Enter a valid email address.';
    if (p.completed && (p.completed > today() || p.completed < p.start))
        e.completed = 'Completion must be between actual start and today.';
    if (['Completed — Payment Pending', 'Closed — Fully Paid'].includes(p.status)) {
        if (!p.completed)
            e.completed = 'Record the actual completion date.';
        if (!p.approval.trim())
            e.approval = 'Add the final client approval email reference.';
        if (p.milestones.some(m => m.delivery !== 'Approved'))
            e.status = 'Approve all delivery milestones before completing.';
    }
    if (p.status === 'Closed — Fully Paid' && (p.value === '' || finance(p).remaining !== 0))
        e.value = 'Confirm contract value and full payment before closing.';
    if (p.status === 'On Hold' && (!p.holdReason.trim() || !p.reviewDate))
        e.holdReason = 'Add a pause reason and next review date.';
    if (p.status === 'Cancelled' && (!p.cancelReason.trim() || !p.cancelRef.trim()))
        e.cancelReason = 'Record the reason and cancellation communication.';
    for (const m of p.milestones) {
        if (!m.title.trim() || !m.due || !Number.isFinite(m.amount) || m.amount < 0)
            e.milestones = 'Each milestone needs a title, date, and valid amount.';
        if (m.delivery === 'Approved' && !m.approval.trim())
            e.milestones = 'Approved milestones need an approval email reference.';
        if (m.invoice === 'Paid' && (!m.paidDate || m.paidDate > today()))
            e.milestones = 'Paid milestones need a valid payment date.';
    }
    if (p.documents !== undefined && !Array.isArray(p.documents))
        e.documents = 'Invalid project documents.';
    else {
        const ids = new Set();
        for (const d of p.documents || []) {
            if (!d || typeof d.id !== 'string' || ids.has(d.id) || !DOCUMENT_KINDS.includes(d.kind) || typeof d.title !== 'string' || !d.title.trim() || d.title.length > 200) {
                e.documents = 'Each document needs a unique ID, category, and title.';
                break;
            }
            ids.add(d.id);
            if (!d.fileId && !d.url)
                e.documents = 'Upload a document or add its link.';
            if (d.fileId && (!d.fileName || !d.fileSize || d.fileSize > MAX_FILE_BYTES))
                e.documents = 'Invalid uploaded file.';
            if (d.url)
                try {
                    if (!['http:', 'https:'].includes(new URL(d.url).protocol))
                        throw 0;
                }
                catch {
                    e.documents = 'Use a valid http:// or https:// document link.';
                }
            if (['Closure report', 'Retrospective report'].includes(d.kind) && !d.fileId)
                e.documents = 'Closure and retrospective reports require an uploaded document.';
            if (d.kind === 'Loom walkthrough' && !d.url)
                e.documents = 'Add a link to the Loom walkthrough.';
        }
    }
    for (const [key, kind] of Object.entries(REPORT_CHECKS)) {
        if (p.checks[key]?.na)
            e.documents = 'Closure reports cannot be marked not applicable.';
        if (p.checks[key]?.done && (!p.completed || !reportEvidence(p, kind)))
            e.documents = 'Record approved completion and upload the ' + kind.toLowerCase() + ' before completing this requirement.';
    }
    for (const a of p.team)
        if (!a.name || a.hours <= 0 || a.hours > 8 || a.ranges.some(r => !r.start || !r.end || r.end < r.start))
            e.team = 'Each resource needs a name, 0–8 hours/day, and valid date ranges.';
    return e;
}
function transitionError(old, p) { const terminal = ['Completed — Payment Pending', 'Closed — Fully Paid', 'Cancelled']; if (terminal.includes(old.status) && old.status !== p.status && !(old.status === 'Completed — Payment Pending' && p.status === 'Closed — Fully Paid'))
    return 'Only on-hold projects can be resumed. Use a linked upsell for additional work.'; return ''; }
function sampleProjects() { const t = today(); return [['Meridian Banking', 'MB', 'In Progress', 'Istiak Remon', 42000, 14000], ['Forma Studio', 'FS', 'Awaiting Client Approval', 'Tasnia Latif', 18500, 5500], ['Northstar Commerce', 'NC', 'In Progress', 'Sirajum Munira', 28000, 8400], ['Atlas Ventures', 'AV', 'On Hold', 'Sirajum Munira', 12000, 3600], ['Orbit Analytics', 'OA', 'Completed — Payment Pending', 'Tasnia Latif', 24000, 12000], ['Sonder Hospitality', 'SH', 'Not Started', 'Istiak Remon', 9500, 0]].map((r, i) => { const p = blank(); p.id = 'sample-' + i; p.code = 'P-' + String(i + 1).padStart(3, '0'); p.name = String(r[0]); p.company = p.name; p.client = 'Client contact'; p.source = i === 2 ? 'Partnership' : 'Inbound'; p.platforms = [i === 2 ? 'E-commerce' : i === 4 ? 'Dashboard' : 'Website']; p.scopes = ['UI/UX Design', 'Development']; p.pm = String(r[3]); p.lead = PEOPLE[i % PEOPLE.length]; p.kam = KAMS[i % KAMS.length]; p.start = addDays(t, -28); p.end = addDays(t, i === 2 ? -3 : 21 + i * 5); p.value = String(r[4]); p.upfront = String(r[5]); p.status = String(r[2]); p.estimate = '320'; p.sample = true; const count = i === 0 ? 15 : i === 1 ? 15 : i === 2 ? 10 : 15; for (let k = 0; k < count; k++) {
    const g = k < 6 ? 0 : k < 9 ? 1 : 2, j = k < 6 ? k : k < 9 ? k - 6 : k - 9;
    p.checks[`${g}-${j}`] = { done: true, note: 'Sample checklist record', by: 'RevPilot', at: t };
} ; p.milestones = [{ id: crypto.randomUUID(), title: i === 1 ? 'Design system & core screens' : 'Design handoff', amount: (Number(r[4]) - Number(r[5])) / 2, due: addDays(t, i === 1 ? -2 : 7), delivery: i === 1 ? 'Awaiting Client Approval' : i === 4 ? 'Approved' : 'In Progress', invoice: 'Will Send', approval: i === 4 ? 'Sample approval reference' : '', paidDate: '', quality: true, submitted: i === 1 ? addDays(t, -4) : '' }]; if (i === 3) {
    p.holdReason = 'Awaiting client content and stakeholder availability';
    p.reviewDate = t;
} if (i === 4) {
    p.completed = addDays(t, -5);
    p.approval = 'Sample final acceptance email';
} p.actions = [{ id: crypto.randomUUID(), title: i === 0 ? 'Align next sprint with the client' : 'Confirm next delivery checkpoint', kind: 'Action', due: addDays(t, 2), owner: p.pm, done: false }]; p.history = [{ at: new Date().toISOString(), by: 'RevPilot', text: 'Sample project loaded for exploration' }]; return p; }); }
function projectScope(projects, view, pm) { return projects.filter(p => !p.archived && ((view === 'All projects' && !pm) || p.pm === (pm || PMS[0]))); }
function sopReadiness(p) { const stage = p.completed ? 'Closure' : 'Onboarding'; const keys = SOP.flatMap((g, i) => g.stage === stage ? g.items.map((_, j) => `${i}-${j}`) : []).filter(k => !p.checks[k]?.na); const done = keys.filter(k => checkComplete(p, k)).length; return { stage, done, total: keys.length, outstanding: keys.length - done, dueDate: p.completed ? addDays(p.completed, 7) : p.start }; }


 // ---- Supabase-backed API layer (replaces the offline localStorage shim) ----
 const cfg = window.REVPILOT_CONFIG || {};
 const sb = window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
 window.revpilotSupabase = sb;
 const nativeFetch = window.fetch.bind(window);
 const BUCKET = 'project-files';
 let memberCache = null;

 const json = (body, status = 200) => Response.json(body, { status });
 const statusFor = (e) => ({ P0400: 400, P0401: 401, P0403: 403, P0409: 409, '42501': 403 })[e && e.code] || 500;
 const fail = (e, fallback) => json({ error: (e && e.message) || fallback || 'Something went wrong. Please try again.' }, statusFor(e));

 function signInUrl() {
   const here = location.pathname + location.search + location.hash;
   return '/signin?return_to=' + encodeURIComponent(here || '/');
 }

 let sessionPromise = null;
 async function requireSession() {
   if (!sessionPromise) sessionPromise = sb.auth.getSession().then(r => r.data.session);
   const session = await sessionPromise;
   if (!session) {
     location.replace(signInUrl());
     return new Promise(() => {}); // page is navigating away
   }
   return session;
 }
 sb.auth.onAuthStateChange((event, session) => {
   sessionPromise = Promise.resolve(session);
   if (event === 'SIGNED_OUT') { memberCache = null; location.replace('/signin'); }
 });

 async function me() {
   if (memberCache) return memberCache;
   const { data, error } = await sb.rpc('ensure_member');
   if (error) throw error;
   memberCache = data;
   window.__rpMember = data;
   return data;
 }

 async function loadProjects() {
   const { data, error } = await sb.from('projects').select('data').order('code');
   if (error) throw error;
   return (data || []).map(r => normalizeReportChecks(r.data));
 }

 function b64ToBytes(b64) { const bin = atob(b64); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }

 async function workspaceApi(url, opts) {
   const path = String(url);
   const method = (opts.method || 'GET').toUpperCase();
   if (path === '/api/workspace/accept') {
     const { token } = JSON.parse(opts.body || '{}');
     const { data, error } = await sb.rpc('accept_invite', { invite_token: String(token || '') });
     if (error) return fail(error, 'Could not accept the invitation.');
     memberCache = data;
     window.__rpMember = data;
     return json({ member: data });
   }
   const member = await me();
   if (path === '/api/workspace') {
     const { data: members, error: mErr } = await sb.from('members').select('user_id,email,name,pm,role,onboarded').order('created_at');
     if (mErr) throw mErr;
     let invites = [];
     if (member.role === 'Super admin') {
       const { data, error } = await sb.from('invites').select('id,email,name,role,status,expires').order('created_at', { ascending: false });
       if (error) throw error;
       invites = (data || []).map(i => ({ ...i, expires: new Date(i.expires).toISOString() }));
     }
     return json({ member: { ...member, workspace_id: 'revpilot' }, members: members || [], invites });
   }
   if (path === '/api/workspace/onboard') {
     const { error } = await sb.rpc('mark_onboarded');
     if (error) return fail(error, 'Could not save onboarding. Try again.');
     memberCache = { ...member, onboarded: true };
     return json({ ok: true });
   }
   if (path === '/api/workspace/velocity') {
     if (method === 'GET') {
       const { data, error } = await sb.from('velocity').select('data').order('week');
       if (error) throw error;
       return json({ entries: (data || []).map(r => r.data) });
     }
     const e = JSON.parse(opts.body || '{}');
     if (!e.pm || !e.week || !e.projectId) return json({ error: 'Choose a PM, week and project.' }, 400);
     e.id = e.pm + '|' + e.week + '|' + e.projectId;
     const { error } = await sb.from('velocity').upsert({ id: e.id, pm: e.pm, week: e.week, project_id: e.projectId, data: e, updated_at: new Date().toISOString() });
     if (error) return fail(error, 'Could not save weekly hours.');
     return json({ entry: e });
   }
   if (path === '/api/workspace/invite') {
     const body = JSON.parse(opts.body || '{}');
     if (body.revoke) {
       const { error } = await sb.rpc('revoke_invite', { invite_id: body.revoke });
       if (error) return fail(error, 'Could not revoke the invitation.');
       return json({ ok: true });
     }
     const { data, error } = await sb.rpc('create_invite', { invite_email: String(body.email || ''), invite_role: String(body.role || 'Admin') });
     if (error) return fail(error, 'Could not create the invitation.');
     return json({ url: location.origin + '/#join/' + data.token });
   }
   return json({ error: 'Not found.' }, 404);
 }

 async function filesApi(url, opts) {
   const member = await me();
   if ((opts.method || 'GET').toUpperCase() === 'POST') {
     const input = JSON.parse(opts.body || '{}');
     const { data: proj, error: pErr } = await sb.from('projects').select('id').eq('id', String(input.projectId || '')).maybeSingle();
     if (pErr) throw pErr;
     if (!proj) return json({ error: 'Save the project before uploading documents.' }, 404);
     const extension = String(input.name || '').split('.').pop().toLowerCase();
     let bytes;
     try { bytes = b64ToBytes(String(input.data || '')); } catch { bytes = new Uint8Array(); }
     if (!FILE_EXTENSIONS.includes(extension) || !bytes.length || bytes.length > MAX_FILE_BYTES || bytes.length !== input.size)
       return json({ error: 'Choose a supported file, up to 10 MB.' }, 400);
     const fileId = crypto.randomUUID();
     const { error: upErr } = await sb.storage.from(BUCKET).upload(proj.id + '/' + fileId, new Blob([bytes], { type: 'application/octet-stream' }), { upsert: false, contentType: 'application/octet-stream' });
     if (upErr) return fail(upErr, 'The document could not be uploaded.');
     const row = { file_id: fileId, project_id: proj.id, file_name: String(input.name), file_size: bytes.length, uploaded_by: member.name };
     const { data: saved, error: insErr } = await sb.from('project_files').insert(row).select('file_id,file_name,file_size,uploaded_by,at').single();
     if (insErr) return fail(insErr, 'The document could not be recorded.');
     return json({ file: { fileId: saved.file_id, fileName: saved.file_name, fileSize: saved.file_size, uploadedBy: saved.uploaded_by, at: new Date(saved.at).toISOString() } }, 201);
   }
   const id = decodeURIComponent(String(url).split('/')[3] || '');
   const { data: meta, error } = await sb.from('project_files').select('project_id,file_name').eq('file_id', id).maybeSingle();
   if (error) throw error;
   if (!meta) return json({ error: 'File not found.' }, 404);
   const { data: blob, error: dErr } = await sb.storage.from(BUCKET).download(meta.project_id + '/' + id);
   if (dErr || !blob) return json({ error: 'This file could not be downloaded. Please try again.' }, 404);
   return new Response(blob, { headers: { 'Content-Type': 'application/octet-stream' } });
 }

 async function projectsApi(opts) {
   if ((opts.method || 'GET').toUpperCase() === 'GET') return json({ projects: await loadProjects() });
   await me();
   const body = JSON.parse(opts.body || '{}');
   const p = body.project;
   if (!p || typeof p !== 'object') return json({ error: 'Invalid project.' }, 400);
   const all = await loadProjects();
   const old = all.find(x => x.id === p.id);
   if (body.importing && (old || importDuplicate(p, all))) return json({ error: 'Duplicate project: original ID or project name and client already exists.' }, 409);
   if (old && old.version !== p.version) return json({ error: 'This project changed. Reload before saving.' }, 409);
   const errors = validate(p, all), tr = old ? transitionError(old, p) : '';
   if (Object.keys(errors).length || tr) return json({ error: tr || Object.values(errors)[0] }, 400);
   const { data, error } = await sb.rpc('save_project', { p, reason: body.reason || null, importing: !!body.importing });
   if (error) return fail(error, 'Save failed');
   return json({ project: normalizeReportChecks(data) });
 }

 window.fetch = async function (url, opts = {}) {
   const path = String(url);
   if (!path.startsWith('/api/')) return nativeFetch(url, opts);
   try {
     await requireSession();
     if (path.startsWith('/api/workspace')) return await workspaceApi(path, opts);
     if (path.startsWith('/api/project-files')) return await filesApi(path, opts);
     if (path === '/api/projects') return await projectsApi(opts);
     return json({ error: 'Not found.' }, 404);
   } catch (e) {
     return fail(e, 'Could not reach RevPilot. Check your connection and try again.');
   }
 };
 })();
