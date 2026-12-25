'use strict';
/* ---------- storage ---------- */
const $ = id => document.getElementById(id);
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const colleges = read('cc_colleges', []);
// Data saved before colleges were added belongs to a first "My College" entry.
if (!colleges.length && read('campushub_v4', null)) {
  colleges.push({ id: 'old', name: read('campushub_v4', {}).site?.name || 'My College', key: 'campushub_v4' }); localStorage.setItem('cc_colleges', JSON.stringify(colleges));
}
let chosen = null;
try { chosen = localStorage.getItem('cc_college'); } catch {}
const college = colleges.find(c => c.id === chosen) || colleges[0];
const KEY = college ? college.key : 'campushub_v4';
const LISTS = ['users', 'clubs', 'advisors', 'members', 'pendingMembers', 'events', 'updates',
  'leadership', 'forms', 'responses', 'funds', 'photos', 'sessions', 'hprobs', 'hteams', 'hscores',
  'comps', 'cultural', 'sports', 'workshops', 'sponsors', 'memories', 'tickets', 'qrs', 'waits', 'fb', 'audit'];function normalise(data) {
  LISTS.forEach(k => { if (!Array.isArray(data[k])) data[k] = []; });
  data.site = data.site || { name: college ? college.name : '' };
  data.cert = data.cert || {};
  // Older registrations point to a form; link them straight to the event.
  data.responses.forEach(r => { r.eventId = r.eventId || data.forms.find(f => f.id === r.formId)?.eventId; });
  return data;
}
let S = normalise(read(KEY, {}));
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
  catch { toast('Could not save. Browser storage is full or blocked.'); return false; }
};
/* ---------- helpers ---------- */
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const today = () => new Date().toLocaleDateString('en-CA');
const niceDate = d => d ? new Date(d + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const byDate = (a, b) => String(a.date).localeCompare(String(b.date));
const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');
let me = null, tab = 'home', clubId = null, certName = '';
try { me = S.users.find(u => u.role === 'super' && u.u === sessionStorage.getItem('ch_user')) || null; } catch {}
const isAdmin = () => me?.role === 'super';
const hasAdmin = () => S.users.some(u => u.role === 'super');
const clubNames = () => S.clubs.map(c => c.name);
const eventNames = () => S.events.map(e => e.title);
const log = text => { S.audit.push({ ts: Date.now(), by: me?.u || 'guest', text }); S.audit = S.audit.slice(-300); };
const coverStyle = e => e.poster ? `style="background-image:url('${esc(e.poster)}')"` : '';
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(el.timer);
  el.timer = setTimeout(() => el.classList.remove('on'), 2500);
}
const btn = (label, act, arg = '', cls = 'sm') =>
  `<button class="btn ${cls}" data-act="${act}" data-arg="${esc(arg)}">${label}</button>`;
const tools = (list, id) => isAdmin()
  ? btn('Edit', 'edit', `${list}:${id}`, 'ghost sm') + ' ' + btn('Delete', 'del', `${list}:${id}`, 'bad sm') : '';
const heading = (title, extra = '') => `<div class="top"><h2>${title}</h2><div>${extra}</div></div>`;
const empty = text => `<div class="card empty">${text}</div>`;
const grid = (items, text) => items.length ? `<div class="grid">${items.join('')}</div>` : empty(text);
const table = (heads, rows, text = 'Nothing here yet.') => rows.length
  ? `<div class="tw"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${
    rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
  : empty(text);
const logo = c => c.logo ? `<img class="logoimg" src="${esc(c.logo)}" alt="">` : '';
/* ---------- dialog forms ---------- */
let onSubmit = null;
function field(f) {
  const { name, label, type = 'text', options = [], value = '', optional } = f;
  const req = optional ? '' : 'required';
  let input;
  if (type === 'select') {
    input = `<select name="${name}" ${req}>${options.map(o =>
      `<option ${o === value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  } else if (type === 'textarea') {
    input = `<textarea name="${name}" rows="3" ${req}>${esc(value)}</textarea>`;
  } else if (type === 'file') {
    input = `<input name="${name}" type="file" accept="${f.accept || 'image/png,image/jpeg,image/webp'}" ${req}>`;
  } else {
    input = `<input name="${name}" type="${type}" value="${esc(value)}" ${type === 'number' ? 'min="0"' : ''} ${req}>`;
  }
  return `<label>${label}</label>${input}`;
}
function ask(title, fields, done, okText = 'Save') {
  $('dt').textContent = title;
  $('ds').textContent = okText;
  $('df').innerHTML = fields.map(field).join('');
  onSubmit = done;
  $('dlg').showModal();
}
$('frm').addEventListener('submit', async e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  for (const k in data) if (typeof data[k] === 'string' && k !== 'password') data[k] = data[k].trim();
  try {
    if (await onSubmit(data) === false) return;
    $('dlg').close();
    render();
  } catch (err) { toast(err.message || 'Something went wrong'); }
});
/* ---------- record types ---------- */
const TYPES = {
  clubs: { title: 'club', fields: () => [
    { name: 'name', label: 'Name' },
    { name: 'type', label: 'Type', type: 'select', options: ['Club', 'Committee'] },
    { name: 'advisor', label: 'Faculty advisor', type: 'select', options: ['', ...S.advisors.map(a => a.name)], optional: true },
    { name: 'desc', label: 'About', type: 'textarea', optional: true }] },
  events: { title: 'event', fields: () => [
    { name: 'title', label: 'Event name' },
    { name: 'club', label: 'Organised by', type: 'select', options: clubNames() },
    { name: 'category', label: 'Category', type: 'select', options: ['Technical', 'Cultural', 'Sports', 'Workshop',
      'Other'] },
    { name: 'date', label: 'Date', type: 'date' },
    { name: 'venue', label: 'Venue' },
    { name: 'cap', label: 'Seats (0 = no limit)', type: 'number' },
    { name: 'desc', label: 'Description', type: 'textarea', optional: true }] },
  members: { title: 'member', fields: () => [
    { name: 'name', label: 'Full name' },
    { name: 'club', label: 'Club', type: 'select', options: clubNames() },
    { name: 'role', label: 'Position', type: 'select', options: ['Member', 'Chairperson', 'Vice Chairperson', 'Head', 'Secretary', 'Treasurer', 'Coordinator'] },
    { name: 'dept', label: 'Department', optional: true }] },
  advisors: { title: 'faculty advisor', fields: () => [
    { name: 'name', label: 'Full name' },
    { name: 'dept', label: 'Department' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'phone', label: 'Phone', type: 'tel', optional: true }] },
  updates: { title: 'announcement', fields: () => [
    { name: 'title', label: 'Headline' },
    { name: 'text', label: 'Details', type: 'textarea' },
    { name: 'date', label: 'Date', type: 'date' }] },
  funds: { title: 'fund entry', fields: () => [
    { name: 'type', label: 'Type', type: 'select', options: ['Income', 'Expense'] },
    { name: 'clubName', label: 'Club', type: 'select', options: clubNames() },
    { name: 'amount', label: 'Amount (₹)', type: 'number' },
    { name: 'note', label: 'What was it for?' },
    { name: 'date', label: 'Date', type: 'date' }] }
};
const F = (name, label, extra = {}) => ({ name, label, ...extra });
const pick = (name, label, options) => ({ name, label, type: 'select', options: typeof options === 'function' ? options()
  : options });
const dateField = F('date', 'Date', { type: 'date' }), venueField = F('venue', 'Venue');
const addType = (key, title, list, cols, open) => { TYPES[key] = { title, fields: () => list(), cols, open }; };addType('hprobs', 'problem statement', () => [F('ptitle', 'Problem title'), F('domain', 'Domain'),
  pick('level', 'Difficulty', ['Easy', 'Medium', 'Hard']), F('desc', 'Details', { type: 'textarea', optional: true })], ['ptitle', 'domain', 'level', 'desc']);
addType('hteams', 'team', () => [F('tname', 'Team name'), pick('event', 'Event', eventNames), F('members', 'Members (comma separated)'),
  pick('prob', 'Problem', () => ['Open', ...S.hprobs.map(p => p.ptitle)]), F('repo', 'Project link', { type: 'url',
    optional: true })],
  ['tname', 'event', 'members', 'prob', 'repo'], true);
addType('hscores', 'judge score', () => [pick('team', 'Team', () => S.hteams.map(t => t.tname)), F('judge', 'Judge'), ...[['inn', 'Innovation'], ['tech', 'Technical'], ['imp', 'Impact'], ['pres', 'Presentation']]
    .map(([n, l]) => F(n, `${l} (0-10)`, { type: 'number' }))], ['team', 'judge', 'inn', 'tech', 'imp', 'pres']); addType('comps', 'competition', () => [F('title', 'Title'), dateField, venueField, pick('mode', 'Entry', ['Individual', 'Team']),
  F('result', 'Results', { optional: true })], ['title', 'date', 'venue', 'mode', 'result']); addType('cultural',
    'cultural activity', () => [F('title', 'Title'), dateField, venueField, F('perf', 'Performers', { optional: true })], ['title', 'date', 'venue', 'perf']);
addType('sports', 'fixture', () => [F('title', 'Tournament'), F('sport', 'Sport'), F('teams', 'Teams'), dateField,
  F('score', 'Score', { optional: true })], ['title', 'sport', 'teams', 'date', 'score']);
addType('workshops', 'workshop', () => [F('title', 'Title'), F('speaker', 'Speaker'), dateField, venueField], ['title', 'speaker', 'date', 'venue']);
addType('sponsors', 'sponsor', () => [F('sname', 'Sponsor'), pick('pkg', 'Package', ['Title', 'Gold', 'Silver', 'Bronze', 'In-kind']),
  F('amt', 'Amount (₹)', { type: 'number' }), pick('pay', 'Payment', ['Pledged', 'Received'])], ['sname', 'pkg',
 'amt', 'pay']);
addType('memories', 'memory', () => [F('title', 'Title'), dateField, F('summary', 'Summary', { type: 'textarea' }),
  F('link', 'Video or document link', { type: 'url', optional: true })], ['title', 'date', 'summary', 'link']); function editRecord(list, id) {
  const type = TYPES[list], rec = S[list].find(x => x.id === id);
  if (['events', 'members', 'funds'].includes(list) && !S.clubs.length) return toast('Add a club first');
  if (list === 'hteams' && !S.events.length) return toast('Add an event first');
  if (list === 'hscores' && !S.hteams.length) return toast('Register a team first');
  const current = { date: today(), ...rec };
  if (list === 'funds' && rec) current.clubName = S.clubs.find(c => c.id === rec.club)?.name;
  const fields = type.fields().map(f => {
    const value = current[f.name] ?? '';
    // Keep a saved value that is not in the current list, such as a custom position.
    const options = f.options && value && !f.options.includes(value) ? [...f.options, value] : f.options;
    return { ...f, value, options };
  });
  ask(`${rec ? 'Edit' : 'Add'} ${type.title}`, fields, data => {
    if (list === 'clubs' && S.clubs.some(c => c !== rec && c.name.toLowerCase() === data.name.toLowerCase())) {
      toast('A club with that name already exists');
      return false;
    }
    if ('cap' in data) data.cap = Number(data.cap);
    if (list === 'hscores' && ['inn', 'tech', 'imp', 'pres'].some(k => data[k] > 10)) { toast('Scores go from 0 to 10'); return false; }
    if (list === 'funds') {
      data.amount = Number(data.amount);
      data.club = S.clubs.find(c => c.name === data.clubName)?.id || '';
      delete data.clubName;
    }
    if (list === 'clubs' && rec && rec.name !== data.name) {
      [...S.members, ...S.events, ...S.leadership, ...S.pendingMembers]
        .forEach(x => { if (x.club === rec.name) x.club = data.name; });
    }
    if (rec) Object.assign(rec, data);
    else S[list].push({ id: uid(), user: me.u, status: list === 'members' ? 'approved' : undefined, ...data });
    log(`${rec ? 'Edited' : 'Added'} ${type.title}: ${data.title || data.name || data.tname || data.team || ''}`);
    return save();
  });
}
function removeRecord(list, id) {
  const rec = S[list].find(x => x.id === id);
  if (!rec || !confirm('Delete this item?')) return;
  if (list === 'clubs') {
    ['members', 'leadership', 'pendingMembers'].forEach(k => { S[k] = S[k].filter(x => x.club !== rec.name); });
  }
  if (list === 'events') {
    ['responses', 'forms', 'photos', 'sessions', 'waits', 'fb'].forEach(k => { S[k] = S[k].filter(x => x.eventId
 !== id); });
  }
  S[list] = S[list].filter(x => x.id !== id);
  log(`Deleted from ${list}: ${rec.title || rec.name || rec.tname || ''}`);
  save();
  render();
}
/* ---------- sign in ---------- */
async function hash(password, salt) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode(salt), iterations: 150000, hash: 'SHA-256' }, key, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function setPassword(user, password) {
  if (password.length < 6) throw new Error('Password needs at least 6 characters');
  user.s = uid() + uid();
  user.h = await hash(password, user.s);
  delete user.p;
}
function signIn(user) {
  me = user;
  try { user ? sessionStorage.setItem('ch_user', user.u) : sessionStorage.removeItem('ch_user'); } catch {}
}
const credentials = [
  { name: 'username', label: 'Username' },
  { name: 'password', label: 'Password', type: 'password' }];
let fails = 0, lockedUntil = 0;
function loginForm() {
  if (!hasAdmin()) return signupForm();
  ask('Admin log in', credentials, async d => {
    if (Date.now() < lockedUntil) { toast('Too many attempts. Wait 30 seconds.'); return false; }
    const user = S.users.find(u => u.role === 'super' && u.u === d.username.toLowerCase());
    const ok = user && (user.h ? await hash(d.password, user.s) === user.h : user.p === d.password);
    if (!ok) {
      if (++fails >= 5) { lockedUntil = Date.now() + 30000; fails = 0; }
      toast('Wrong username or password');
      return false;
    }
    fails = 0;
    if (user.p) { await setPassword(user, d.password).catch(() => {}); save(); }
    signIn(user);
  }, 'Log in');
}
async function createUser(d, role) {
  const u = d.username.toLowerCase();
  if (S.users.some(x => x.u === u)) throw new Error('That username is taken');
  const user = { u, name: d.name, role };
  await setPassword(user, d.password);
  S.users.push(user);
  save();
  return user;
}
function signupForm() {
  if (hasAdmin()) return loginForm();
  ask('Create the admin account', [{ name: 'name', label: 'Full name' }, ...credentials],
    async d => signIn(await createUser(d, 'super')), 'Create');
}
/* ---------- events and registrations ---------- */
const regsFor = eventId => S.responses.filter(r => r.eventId === eventId);
const myReg = eventId => me && regsFor(eventId).find(r => r.user === me.u);
const formOf = eventId => S.forms.find(f => f.eventId === eventId);
const capOf = e => Number(formOf(e.id)?.limit) || Number(e.cap) || 0;
const isFull = e => capOf(e) > 0 && regsFor(e.id).length >= capOf(e);
function eventAction(e) {
  if (isAdmin()) return btn('Attendance', 'attend', e.id) + ' ' + btn('Form', 'formedit', e.id, 'ghost sm') + ' ' + tools('events', e.id);
  const f = formOf(e.id);
  if (e.date < today() || f?.open === false || (f?.deadline && f.deadline < today())) return '<span class="pill">Closed</span>';
  return isFull(e) ? '<span class="pill">Full</span>' : btn('Register', 'register', e.id);
}
function eventCard(e) {
  const d = new Date(e.date + 'T00:00');
  return `<article class="card evc"><div class="cov" ${coverStyle(e)}><span class="pill">${esc(e.category ||
    'Event')}</span>
    <b>${d.getDate()}<br><small>${d.toLocaleDateString('en-GB', { month: 'short' })}</small></b></div>
    <div class="evb"><h3>${esc(e.title)}</h3><div class="meta">${esc(e.venue)} · ${esc(e.club)}</div>
    <div class="meta">${regsFor(e.id).length}${capOf(e) ? ' / ' + capOf(e) : ''} registered</div>
    <div class="row">${btn('Details', 'detail', e.id, 'ghost sm')}${eventAction(e)}</div></div></article>`;
}
function addRegistration(e, user, extra = {}) {
  S.responses.push({ id: uid(), eventId: e.id, formId: formOf(e.id)?.id, user: user.u, name: user.name,
    time: today(), att: false, ...extra });
}
function register(eventId) {
  const e = S.events.find(x => x.id === eventId), f = formOf(eventId);
  if (!e || isAdmin() || isFull(e) || e.date < today()) return;
  // Name is already known from the account, so only ask for the extra questions.
  const questions = (f?.fields || []).filter(q => q.label !== 'Full name');
  const fee = Number(f?.fee) || 0;
  const finish = (d = {}) => {
    const ans = Object.fromEntries(questions.map(q => [q.id, d['q_' + q.id] || '']));
    const pay = fee ? { mode: d.mode, ref: d.ref, amount: fee, status: 'Pending' } : null;
    const who = { u: uid(), name: d.name };
    if (regsFor(eventId).some(r => r.contact === d.contact)) { toast('This email or phone is already registered'); return false; }
    addRegistration(e, who, { ans, pay, contact: d.contact });
    if (!save()) return false;
    info('You are registered', `<p>Show this ID at the entry desk</p><p class="passid">${esc(S.responses.at(-1).id.toUpperCase())}</p>`);
  };
  const fields = [F('name', 'Full name'), F('contact', 'Email or phone'), ...questions.map(q => ({ name: 'q_' + q.id,
    label: esc(q.label), optional: !q.req,
    type: ['select', 'radio', 'checkbox'].includes(q.type) ? 'select' : q.type,
    options: String(q.opts || '').split('\n').filter(Boolean) }))];
  if (fee) fields.push(pick('mode', `Pay ${money(fee)}. ${esc(f.payinfo || '')}`, ['UPI', 'Bank transfer', 'Cash at college desk']),
    F('ref', 'Payment reference number', { optional: true }));
  ask(`Register: ${e.title}`, fields, finish, 'Register');
}
function editForm(eventId) {
  const e = S.events.find(x => x.id === eventId);
  let f = formOf(eventId);
  const old = f?.fields || [];
  ask(`Registration form: ${e.title}`, [
    F('questions', 'Extra questions, one per line', { type: 'textarea', optional: true, value: old.map(q => q.label).join('\n') }),
    F('fee', 'Fee (₹)', { type: 'number', optional: true, value: f?.fee }),
    F('payinfo', 'Payment instructions (UPI ID, desk timings)', { optional: true, value: f?.payinfo }),
    F('deadline', 'Last date to register', { type: 'date', optional: true, value: f?.deadline })], d => {
    const fields = d.questions.split('\n').map(x => x.trim()).filter(Boolean)
      .map(label => old.find(q => q.label === label) || { id: uid(), type: 'text', label, req: true, opts: '' });
    if (!f) S.forms.push(f = { id: uid(), eventId, title: e.title, open: true });
    Object.assign(f, { fields, fee: d.fee, payinfo: d.payinfo, deadline: d.deadline });
    return save();
  });
}
function info(title, html) {
  $('it').textContent = title;
  $('ib').innerHTML = html;
  if (!$('info').open) $('info').showModal();
}
function detail(id) {
  const e = S.events.find(x => x.id === id);
  if (!e) return;
  const attended = isAdmin() ? regsFor(id).filter(r => r.att) : [];
  const ratings = S.fb.filter(x => x.eventId === id);
  info(e.title, `<div class="cov" ${coverStyle(e)}></div><p>${niceDate(e.date)} · ${esc(e.venue)} · ${esc(e.club)}</p><p>${esc(e.desc)}</p>
    ${isAdmin() && ratings.length ? `<h3>Feedback</h3>${ratings.map(x => `<p>${esc(x.rating)}/5 · ${esc(x.comment)}</p>`).join('')}` : ''}
    <div class="row">${btn('Add to calendar', 'ics', id)}${attended.map(r => btn('Certificate: ' + esc(r.name),
      'showcert', r.id, 'ghost sm')).join('')}
    ${isAdmin() ? btn('Upload poster', 'poster', id, 'ghost sm') : ''}</div>`);
}
function calendarFile(id) {
  const e = S.events.find(x => x.id === id);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//College Clubs//EN', 'BEGIN:VEVENT', `UID:${e.id}@clubs`, `DTSTART;VALUE=DATE:${e.date.replaceAll('-', '')}`, `SUMMARY:${e.title}`, `LOCATION:${e.venue}`, 'END:VEVENT', 'END:VCALENDAR'];
  download(`${e.title.replace(/\W+/g, '_')}.ics`, new Blob([lines.join('\r\n')], { type: 'text/calendar' }));
}
function attendance(eventId) {
  const list = regsFor(eventId);
  if (!list.length) return toast('No registrations yet');
  $('dt').textContent = 'Mark attendance';
  $('ds').textContent = 'Save';
  $('df').innerHTML = list.map(r => `<label><input type="checkbox" name="${esc(r.id)}" ${r.att ? 'checked' : ''}> ${esc(r.name)}
    <span class="meta">ID ${esc(r.id.toUpperCase())} ${Object.values(r.ans || {}).map(esc).join(', ')}</span></label>${r.pay
    ? `<label><input type="checkbox" name="paid_${esc(r.id)}" ${r.pay.status === 'Paid' ? 'checked' : ''}> ${money(r.pay.amount)} paid
      (${esc(r.pay.mode)} ${esc(r.pay.ref)})</label>` : ''}`).join('');
  onSubmit = d => {
    list.forEach(r => {
      r.att = r.id in d;
      if (r.pay) r.pay.status = `paid_${r.id}` in d ? 'Paid' : 'Pending';
    });
    return save();
  };
  $('dlg').showModal();
}
/* ---------- pages ---------- */
const VIEWS = {
  home() {
    const soon = S.events.filter(e => e.date >= today()).sort(byDate);
    const news = [...S.updates].sort((a, b) => byDate(b, a));
    const stats = [['Clubs', S.clubs.length], ['Members', S.members.length], ['Upcoming events', soon.length],
      ['Pending approvals', S.pendingMembers.length]];
    const quick = [['events', 'Browse events'], ['clubs', 'Clubs']]
      .filter(([k]) => k !== 'mine' || !isAdmin());
    const days = soon[0] ? Math.round((new Date(soon[0].date) - new Date(today())) / 864e5) : 0;
    return `<div class="qa">${quick.map(([k, l]) => `<button data-act="tab" data-arg="${k}">${l}</button>`).join('')}</div>
      <section class="card hero"><h1>${esc(S.site.tagline || 'College Club Management Portal')}</h1>
      <p class="meta">${esc(S.site.about || 'Clubs, committees, hackathons and tech events of your college.')}</p></section>
      ${soon[0] ? `<div class="card">Next event: <b>${esc(soon[0].title)}</b> · ${niceDate(soon[0].date)} ·
        ${days ? `starts in <b>${days} days</b>` : '<b>today</b>'} ${btn('Add to calendar', 'ics', soon[0].id, 'ghost sm')}</div>` : ''}
      ${me ? heading(`Welcome back, ${esc(me.name)}`) : ''}
      <div class="stats">${stats.map(([l, n]) => `<div class="card"><b>${n}</b>${l}</div>`).join('')}</div> ${heading('Upcoming events')}${grid(soon.slice(0, 3).map(eventCard), 'No upcoming events.')}
      ${heading('Announcements', isAdmin() ? btn('Add', 'edit', 'updates') : '')}
      ${news.map(u => `<div class="card"><h3>${esc(u.title)}</h3><p>${esc(u.text)}</p>
        <span class="meta">${niceDate(u.date)}</span><div class="row">${tools('updates', u.id)}</div></div>`).join('')
        || empty('No announcements yet.')}`;
  },
  clubs() {
    return heading('Clubs and committees', isAdmin() ? btn('Add club', 'edit', 'clubs') : '') +
      grid(S.clubs.map(c => `<article class="card">${logo(c) || `<span class="mark">${esc(c.name[0])}</span>`}<h3>${esc(c.name)}</h3>
        <span class="pill">${esc(c.type)}</span> <span class="meta">${S.members.filter(m => m.club === c.name).length} members</span>
        <div class="row">${btn('Open', 'club', c.id)}${tools('clubs', c.id)}</div></article>`), 'No clubs yet.');
  },
  club() {
    const c = S.clubs.find(x => x.id === clubId);
    if (!c) return empty('Club not found.');
    const members = S.members.filter(m => m.club === c.name);
    const roleOf = m => S.leadership.find(l => l.memberId === m.id)?.designation || m.role || 'Member';
    const leaders = members.filter(m => roleOf(m) !== 'Member');
    const advisor = S.advisors.find(a => a.name === c.advisor);
    const events = S.events.filter(e => e.club === c.name).sort(byDate);
    return `<div class="row">${btn('All clubs', 'tab', 'clubs', 'ghost sm')}</div>
      ${heading(esc(c.name), isAdmin() ? btn('Upload logo', 'logo', c.id, 'ghost sm') : btn('Join this club', 'join', c.name))}
      <div class="banner" ${c.banner ? `style="background-image:url('${esc(c.banner)}')"` : ''}></div><br>
      ${isAdmin() ? `<p>${btn('Change banner', 'banner', c.id, 'ghost sm')}</p>` : ''}
      <div class="card">${logo(c)}<p>${esc(c.desc || 'No description yet.')}</p>
        <b>Faculty advisor:</b> ${esc(c.advisor || 'Not assigned')}
        ${advisor ? `· <a href="mailto:${esc(advisor.email)}">${esc(advisor.email)}</a>` : ''}</div> ${heading('Leadership')}${grid(leaders.map(m => `<div class="card"><h3>${esc(m.name)}</h3>
        <span class="pill">${esc(roleOf(m))}</span></div>`), 'No leaders assigned yet.')} ${heading('Members')}${table(['Name', 'Position', 'Department'],
        members.map(m => [esc(m.name), esc(roleOf(m)), esc(m.dept)]))}
      ${heading('Events')}${grid(events.map(eventCard), 'No events yet.')}`;
  },
  events() {
    const next = S.events.filter(e => e.date >= today()).sort(byDate)[0];
    const opts = (first, list) => `<option value="">${first}</option>` + list.map(x => `<option>${esc(x)}</option>`).join('');
    return heading('Events', isAdmin() ? btn('Add event', 'edit', 'events') : '') +
      (next ? `<section class="feat"><div class="cov" ${coverStyle(next)}><span class="pill">Featured</span></div><div class="evb">
        <h2>${esc(next.title)}</h2><p>${niceDate(next.date)} · ${esc(next.venue)}<br>Organized by <b>${esc(next.club)}</b></p>
        <p class="meta">${esc(next.desc)}</p>${btn('View details', 'detail', next.id)}</div></section>` : '') +
      `<div class="flt"><input id="find" type="search" placeholder="Search events" aria-label="Search events">
      <select id="fclub" aria-label="Club">${opts('All clubs', clubNames())}</select>
      <select id="fwhen" aria-label="Status">${opts('All dates', ['Upcoming', 'Completed'])}</select></div>` + grid([...S.events].sort((a, b) => byDate(b, a)).map(eventCard), 'No events yet.');
  },
  leadership() {
    const rows = S.members.filter(m => m.role !== 'Member').map(m => [esc(m.club), esc(m.role), esc(m.name),
      esc(m.dept)]);
    S.leadership.forEach(l => rows.push([esc(l.club), esc(l.designation),
      esc(S.members.find(m => m.id === l.memberId)?.name || l.memberName), '']));
    return heading('Club leadership', isAdmin() ? btn('Add leader', 'edit', 'members') : '') +
      table(['Club', 'Position', 'Name', 'Department'], rows, 'No leaders assigned yet.');
  },
  advisors() {
    return heading('Faculty advisors', isAdmin() ? btn('Add advisor', 'edit', 'advisors') : '') +
      grid(S.advisors.map(a => `<div class="card"><h3>${esc(a.name)}</h3><p>${esc(a.dept)}<br>
        <a href="mailto:${esc(a.email)}">${esc(a.email)}</a></p>${tools('advisors', a.id)}</div>`), 'No advisors yet.');
  },
  hackathon() {
    const board = S.hteams.map(t => {
      const sc = S.hscores.filter(x => x.team === t.tname);
      const total = sc.reduce((a, x) => a + +x.inn + +x.tech + +x.imp + +x.pres, 0);
      return { name: t.tname, score: sc.length ? total / sc.length : 0 };
    }).sort((a, b) => b.score - a.score);
    return heading('Hackathon') + `<div class="card"><h3>Leaderboard</h3>${board.map((x, i) =>
      `<p>#${i + 1} ${esc(x.name)} · ${x.score.toFixed(1)} / 40</p><div class="bar2"><i style="width:${x.score * 2.5}%"></i></div>`)
      .join('') || '<p class="meta">Register teams and add scores to see rankings.</p>'}</div>` +
      section('hprobs', 'Problem statements') + section('hteams', 'Teams') + section('hscores', 'Judge scores');
  },
  activities() {
    return [['comps', 'Competitions'], ['cultural', 'Cultural'], ['sports', 'Sports'], ['workshops', 'Workshops and seminars'],
      ['sponsors', 'Sponsorship']].map(([k, l]) => section(k, l)).join('');
  },
  analytics() {
    if (!isAdmin()) return empty('Only the admin can open this page.');
    const bars = (title, rows) => {
      const max = Math.max(1, ...rows.map(r => r[1]));
      return `<div class="card"><h3>${title}</h3>${rows.map(([n, v]) =>
        `<p>${esc(n)} · ${v}</p><div class="bar2"><i style="width:${v / max * 100}%"></i></div>`).join('') || '<p class="meta">No data.</p>'}</div>`;
    };
    return heading('Analytics') + bars('Registrations by event', S.events.map(e => [e.title, regsFor(e.id).length])) + bars('Attendance by event', S.events.map(e => [e.title, regsFor(e.id).filter(r => r.att).length])) +
      bars('Members by club', S.clubs.map(c => [c.name, S.members.filter(m => m.club === c.name).length])) + heading('Activity log') + table(['Time', 'User', 'Action'],
        S.audit.slice(-50).reverse().map(a => [new Date(a.ts).toLocaleString(), esc(a.by), esc(a.text || `${a.act} ${a.label}`)]));
  },
  members() {
    const rows = S.members.map(m => [esc(m.name), esc(m.club), esc(m.role), esc(m.dept), ...(isAdmin() ? [tools('members', m.id)] : [])]);
    const extra = isAdmin() ? btn('Add member', 'edit', 'members') + ' ' + btn('Export CSV', 'csv', '', 'ghost sm')
      : btn('Request membership', 'join');
    return heading('Members', extra) +
      `<input id="find" type="search" placeholder="Search by name, club or position" aria-label="Search members"><br><br>`
        +
      table(['Name', 'Club', 'Position', 'Department', ...(isAdmin() ? [''] : [])], rows, 'No members yet.');
  },
  gallery() {
    const cards = [...S.photos].reverse().map(p => {
      const e = S.events.find(x => x.id === p.eventId);
      return `<figure class="card" style="margin:0"><img class="photo" src="${esc(p.src)}" alt="${esc(p.cap || 'Event photo')}" loading="lazy">
        <figcaption><b>${esc(e?.title || 'Club life')}</b><div class="meta">${esc(p.cap)}</div>
        ${isAdmin() ? btn('Delete', 'del', `photos:${p.id}`, 'bad sm') : ''}</figcaption></figure>`;
    });
    return heading('Event gallery', isAdmin() ? btn('Add photo', 'photo') : '') + grid(cards, 'No photos yet.') + section('memories', 'Memories');
  },
  admin() {
    if (!isAdmin()) return empty('Only the admin can open this page.');
    const pending = S.pendingMembers.map(p => [esc(p.name), esc(p.club), esc(p.dept),
      btn('Approve', 'approve', p.id) + ' ' + btn('Reject', 'reject', p.id, 'bad sm')]);
    const advisors = S.advisors.map(a => [esc(a.name), esc(a.dept), esc(a.email), esc(a.phone), tools('advisors', a.id)]); const users = S.users.filter(u => u.role === 'super').map(u => [esc(u.name), esc(u.u), 'Admin',
      btn('Reset password', 'password', u.u, 'ghost sm') + (u === me ? '' : ' ' + btn('Delete', 'deluser', u.u, 'bad sm'))]);
    const sum = type => S.funds.filter(f => f.type === type).reduce((t, f) => t + Number(f.amount), 0);
    const funds = [...S.funds].sort((a, b) => byDate(b, a)).map(f => [niceDate(f.date),
      esc(S.clubs.find(c => c.id === f.club)?.name || 'General'), esc(f.note || f.category), esc(f.type), money(f.amount), tools('funds', f.id)]);
    return heading(`Membership requests (${pending.length})`) + table(['Name', 'Club', 'Department', ''], pending, 'No pending requests.') +
      heading('Faculty advisors', btn('Add advisor', 'edit', 'advisors')) + table(['Name', 'Department', 'Email', 'Phone', ''], advisors) +
      heading('Club funds', btn('Add entry', 'edit', 'funds')) +
      `<p>Income ${money(sum('Income'))} · Expenses ${money(sum('Expense'))} · <b>Balance ${money(sum('Income') - sum('Expense'))}</b></p>` +
      table(['Date', 'Club', 'Details', 'Type', 'Amount', ''], funds) +
      heading('Admin accounts', btn('Add admin', 'adduser')) + table(['Name', 'Username', 'Role', ''], users) + heading('Portal settings') + `<div class="card"><div class="row">${btn('Edit college info', 'site')}
        ${btn('Certificate design', 'certdesign')}${btn('Download backup', 'backup', '', 'ghost sm')}
        ${btn('Restore backup', 'restore', '', 'bad sm')}</div>
        <p class="meta">Data is stored only in this browser. The backup includes password hashes, so keep it private.</p></div>`;
  }
};
function section(key, title) {
  const type = TYPES[key], canAdd = isAdmin() || (type.open && me);
  const show = v => /^https?:\/\//.test(v) ? `<a href="${esc(v)}" target="_blank" rel="noopener noreferrer">Open</a>` : esc(v);
  const labels = Object.fromEntries(type.fields().map(f => [f.name, f.label]));
  return heading(title, canAdd ? btn(`Add ${type.title}`, 'add', key) : '') +
    table([...type.cols.map(c => labels[c]), ''], S[key].map(x => [...type.cols.map(c => show(x[c])), tools(key,
 x.id)]));
}
const GROUPS = [
  ['Overview', [['home', 'Dashboard']]],
  ['Events and clubs', [['events', 'Events'],
    ['hackathon', 'Hackathon'], ['activities', 'Activities'], ['clubs', 'Clubs'], ['leadership', 'Leadership'],
    ['members', 'Members'], ['advisors', 'Faculty advisors'], ['gallery', 'Gallery']]],
  ['Administration', [['admin', 'Admin panel'], ['analytics', 'Analytics']]]];
const allowed = k => (!['admin', 'analytics'].includes(k) || isAdmin()) && (k !== 'mine' || !isAdmin()); function render()
  {
  const name = S.site.name || 'College';
  const mark = S.site.logo ? `<img src="${esc(S.site.logo)}" alt="College logo">` : esc(name[0]);
  const item = ([k, label]) => `<button data-act="tab" data-arg="${k}" title="${label}"
    aria-current="${k === tab || (k === 'clubs' && tab === 'club')}"><span>${label}</span></button>`;
  $('sbh').innerHTML = `<span class="mark">${mark}</span><div><b>${esc(name)}</b><small>Club Management Portal</small></div>`;
  $('nav').innerHTML = GROUPS.map(([g, list]) => {
    const items = list.filter(([k]) => allowed(k));
    return items.length ? `<h4>${g}</h4>${items.map(item).join('')}` : '';
  }).join('');
  $('cbar').innerHTML = `<span class="mark">${mark}</span><div><b>College Club Management Portal</b>
    <span class="meta">${esc(name)}</span></div>${isAdmin() ? btn('Edit logo and name', 'brand', '', 'ghost sm')
 : ''}`;
  const [group, entry] = GROUPS.flatMap(([g, l]) => l.map(x => [g, x])).find(([, x]) => x[0] === tab) || ['Events and clubs', ['club', 'Club']];
  $('sec').innerHTML = `<small>${group}</small><b>${entry[1]}</b>`;
  const news = [...S.updates.map(u => u.title), ...S.events.filter(e => e.date >= today()).sort(byDate).map(e =>
 `${e.title} · ${niceDate(e.date)}`)];
  $('ticker').innerHTML = `<span>${esc(news.slice(0, 6).join(' • ') || 'Welcome to the club portal')}</span>`; $('auth').textContent = me ? 'Log out' : hasAdmin() ? 'Admin login' : 'Create admin';
  $('auth').title = me ? `Log out ${me.name}` : 'Admin access';
  $('bnav').innerHTML = [['home', 'Dashboard'], ['events', 'Events'], ['clubs', 'Clubs'], ['hackathon', 'Hackathon']] .map(([k, l]) => `<button data-act="tab" data-arg="${k}" aria-current="${k === tab}">${l}</button>`).join('') +
    '<button data-act="menu">More</button>';
  const links = [['home', 'Dashboard'], ['events', 'Events'], ['clubs', 'Clubs'], ['hackathon', 'Hackathon'],
    ['activities', 'Activities'], ['gallery', 'Gallery'], ['advisors', 'Faculty advisors']];
  const contact = [S.site.email, S.site.phone, S.site.address].filter(Boolean);
  $('ft').innerHTML = `<div class="ftg"><div><h3>${esc(name)}</h3><p>${esc(S.site.about || 'Clubs, committees and events of your college.')}</p></div>
    <nav aria-label="Quick links"><h3>Quick links</h3><ul>${links.map(([k, l]) =>
      `<li><button data-act="tab" data-arg="${k}">${l}</button></li>`).join('')}</ul></nav> <div><h3>Contact</h3>${contact.map(x => `<p>${esc(x)}</p>`).join('') || '<p>Contact details not added yet.</p>'}</div></div>
    <p class="copy">Copyright &copy; ${new Date().getFullYear()} ${esc(name)}. All rights reserved.</p>`;
  const guest = hasAdmin() ? '' : `<div class="card">Set up the portal by creating the admin account. ${btn('Create admin', 'signup')}</div>`;
  $('main').innerHTML = (tab === 'home' ? guest : '') + VIEWS[tab]();
}
/* ---------- files: downloads, images, certificates ---------- */
function download(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function shrink(file, max) {
  return new Promise((done, fail) => {
    if (!file?.size || file.size > 4e6) return fail(new Error('Choose an image under 4 MB'));
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = img.width * scale;
      c.height = img.height * scale;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      done(c.toDataURL('image/webp', .8));
    };
    img.onerror = () => fail(new Error('That file is not a readable image'));
    img.src = url;
  });
}
function exportCsv() {
  // A leading quote stops spreadsheet apps from running a cell as a formula.
  const cell = v => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const rows = [['Name', 'Club', 'Position', 'Department'], ...S.members.map(m => [m.name, m.club, m.role, m.dept])]; download('members.csv', new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
}
function showCertificate(regId) {
  const r = S.responses.find(x => x.id === regId && isAdmin() && x.att);
  const e = S.events.find(x => x.id === r?.eventId);
  if (!e) return;
  const C = { title: 'Certificate of Participation', body: 'for taking part in {event} on {date}.', color: '#1d4ed8', ...S.cert };
  const x = $('cv').getContext('2d');
  const line = (text, y, font, color = '#111827', px = 800, width = 1350) => {
    x.font = font;
    x.fillStyle = color;
    x.fillText(text || '', px, y, width);
  };
  x.textAlign = 'center';
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 1600, 1130);
  x.strokeStyle = C.color;
  x.lineWidth = 14;
  x.strokeRect(40, 40, 1520, 1050);
  line(C.org || S.site.name, 190, '600 40px sans-serif');
  line(C.title, 330, '700 80px Georgia', C.color);
  line('This is to certify that', 450, '32px sans-serif');
  line(r.name, 580, 'italic 700 90px Georgia');
  const body = C.body.replaceAll('{name}', r.name).replaceAll('{event}', e.title).replaceAll('{date}', niceDate(e.date)); line(body, 700, '34px sans-serif');
  [[C.s1n, C.s1t, 420], [C.s2n, C.s2t, 1180]].forEach(([name, role, px]) => {
    line(name, 960, '600 30px sans-serif', '#111827', px, 380);
    line(role, 1000, '26px sans-serif', '#4b5563', px, 380);
  });
  certName = `Certificate-${r.name}-${e.title}.png`.replace(/[^\w.-]+/g, '-');
  $('cert').showModal();
}
function restore() {
  ask('Restore backup (replaces all data)', [{ name: 'file', label: 'Backup file', type: 'file', accept: '.json'
 }], async d => {
    const data = JSON.parse(await d.file.text());
    if (!data?.users?.some(u => u.role === 'super') || !Array.isArray(data.clubs)) throw new Error('Not a valid portal backup');
    const previous = S;
    S = normalise(data);
    if (!save()) { S = previous; return false; }
    signIn(null);
    tab = 'home';
  }, 'Restore');
}
/* ---------- actions ---------- */
const applyLook = () => {
  const look = read('ch_look', {}), root = document.documentElement.style;
  root.fontSize = (look.size || 100) + '%';
  document.body.style.fontSize = (look.size || 100) * .15 + 'px';
  look.accent ? root.setProperty('--brand', look.accent) : root.removeProperty('--brand');
};
const imageAction = (title, max, apply) => ask(title, [F('file', 'Image', { type: 'file' })],
  async d => { apply(await shrink(d.file, max)); return save(); });
function collegePicker() {
  ask('Choose your college', [
    { ...pick('college', 'Registered college', ['', ...read('cc_colleges', []).map(c => c.name)]), optional: true }, F('fresh', 'Or register a new college', { optional: true })], d => {
    const list = read('cc_colleges', []);
    let c = list.find(x => x.name.toLowerCase() === (d.fresh || d.college).toLowerCase());
    if (!c && d.fresh) list.push(c = { id: uid(), name: d.fresh, key: 'campushub_v4__' + uid() });
    if (!c) { toast('Choose or enter a college'); return false; }
    localStorage.setItem('cc_colleges', JSON.stringify(list));
    localStorage.setItem('cc_college', c.id);
    sessionStorage.removeItem('ch_user');
    location.reload();
  }, 'Continue');
}
const ACTIONS = {
  tab: k => { tab = k; document.body.classList.remove('sbo'); render(); scrollTo(0, 0); },
  menu: () => (innerWidth > 900 ? document.documentElement.classList.toggle('min') :
    document.body.classList.toggle('sbo')),
  bell: () => info('Notifications', [...S.updates].sort((a, b) => byDate(b, a)).slice(0, 5)
    .map(u => `<p><b>${esc(u.title)}</b><br>${esc(u.text)}</p>`).join('') +
    S.events.filter(e => e.date >= today()).sort(byDate).slice(0, 3)
      .map(e => `<p>Upcoming: <b>${esc(e.title)}</b> · ${niceDate(e.date)}</p>`).join('') || '<p>You are all caught up.</p>'),
  settings: () => info('Settings', `<div class="row">${btn('Light or dark', 'theme')}${btn('Change college', 'college',
    '', 'ghost sm')}</div>
    <label>Accent colour</label><input type="color" id="accent" value="${read('ch_look', {}).accent || '#2563eb'}"> <label>Text size (%)</label><input type="range" id="size" min="85" max="140" step="5" value="${read('ch_look',
      {}).size || 100}">
    <div class="row">${btn('Reset', 'resetlook', '', 'ghost sm')}</div>`),
  resetlook: () => { localStorage.removeItem('ch_look'); applyLook(); $('info').close(); },
  college: () => { $('info').close(); collegePicker(); },
  infoclose: () => $('info').close(),
  detail,
  formedit: id => isAdmin() && editForm(id),
  ics: calendarFile,
  add: key => { if (isAdmin() || (me && TYPES[key].open)) editRecord(key); },
  poster: id => isAdmin() && ($('info').close(), imageAction('Event poster', 1000, v => { S.events.find(e => e.id === id).poster = v; })),
  banner: id => isAdmin() && imageAction('Club banner', 1200, v => { S.clubs.find(c => c.id === id).banner = v; }),
  brand: () => isAdmin() && ask('College branding', [F('name', 'College name', { value: S.site.name }),
    F('file', 'Logo', { type: 'file', optional: true })], async d => {
    S.site.name = d.name;
    if (d.file.size) S.site.logo = await shrink(d.file, 320);
    return save();
  }),
  pass: eventId => {
    const r = myReg(eventId);
    if (!r) return;
    info('Entry pass', `<div style="text-align:center"><p>Show this ID at the entry desk</p><p class="passid">${esc(r.id.toUpperCase())}</p>
      ${r.pay ? `<p>Payment: ${esc(r.pay.status)}</p>` : ''}</div>`);
  },
  wait: eventId => {
    if (!me) return loginForm();
    S.waits.push({ id: uid(), eventId, formId: formOf(eventId)?.id, user: me.u, name: me.name });
    save();
    render();
  },
  feedback: eventId => {
    $('info').close();
    if (!me || S.fb.some(x => x.eventId === eventId && x.user === me.u)) return toast('You already gave feedback'); ask('Event feedback', [pick('rating', 'Rating (5 is best)', ['5', '4', '3', '2', '1']), F('comment', 'Comments', {
      type: 'textarea' })],
      d => { S.fb.push({ id: uid(), eventId, user: me.u, name: me.name, ...d }); return save(); }, 'Send');
  },
  club: id => { clubId = id; ACTIONS.tab('club'); },
  auth: () => me ? (signIn(null), ACTIONS.tab('home')) : loginForm(),
  signup: signupForm,
  close: () => $('dlg').close(),
  theme: () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('ch_theme', next); } catch {}
  },
  edit: arg => { if (isAdmin()) editRecord(...arg.split(':')); },
  del: arg => { if (isAdmin()) removeRecord(...arg.split(':')); },
  register,
  unreg: eventId => {
    if (!me || !confirm('Cancel your registration?')) return;
    S.responses = S.responses.filter(r => !(r.eventId === eventId && r.user === me.u));
    // The seat goes to the first person on the waitlist.
    const next = S.waits.find(w => w.eventId === eventId);
    if (next) {
      S.waits = S.waits.filter(w => w !== next);
      addRegistration(S.events.find(e => e.id === eventId), { u: next.user, name: next.name });
    }
    save();
    render();
  },
  attend: id => { if (isAdmin()) attendance(id); },
  join: club => {
    if (!S.clubs.length) return toast('No clubs yet');
    ask('Request membership', [
      { name: 'name', label: 'Full name' },
      { name: 'club', label: 'Club', type: 'select', options: clubNames(), value: club },
      { name: 'dept', label: 'Department' }], d => {
      const same = x => x.name === d.name && x.club === d.club;
      if (S.members.some(same) || S.pendingMembers.some(same)) { toast('Already a member or waiting for approval'); return false; }
      S.pendingMembers.push({ id: uid(), ...d });
      toast('Request sent');
      return save();
    }, 'Send');
  },
  approve: id => {
    const p = S.pendingMembers.find(x => x.id === id);
    if (!isAdmin() || !p) return;
    S.members.push({ id: uid(), name: p.name, club: p.club, dept: p.dept, role: 'Member', status: 'approved' }); ACTIONS.reject(id);
  },
  reject: id => {
    if (!isAdmin()) return;
    S.pendingMembers = S.pendingMembers.filter(x => x.id !== id);
    save();
    render();
  },
  adduser: () => isAdmin() && ask('Add admin', [{ name: 'name', label: 'Full name' }, ...credentials], d => createUser(d, 'super')),
  password: u => {
    const user = S.users.find(x => x.u === u);
    if (!isAdmin() || !user) return;
    ask(`New password for ${user.name}`, [{ name: 'password', label: 'Password', type: 'password' }],
      async d => { await setPassword(user, d.password); return save(); });
  },
  deluser: u => {
    if (!isAdmin() || u === me.u || !confirm('Delete this account?')) return;
    S.users = S.users.filter(x => x.u !== u);
    save();
    render();
  },
  logo: id => {
    const c = S.clubs.find(x => x.id === id);
    if (!isAdmin() || !c) return;
    ask(`Logo for ${c.name}`, [{ name: 'file', label: 'Image', type: 'file' }],
      async d => { c.logo = await shrink(d.file, 256); return save(); });
  },
  photo: () => {
    if (!isAdmin()) return;
    if (!S.events.length) return toast('Add an event first');
    ask('Add photo', [
      { name: 'event', label: 'Event', type: 'select', options: S.events.map(e => e.title) },
      { name: 'cap', label: 'Caption', optional: true },
      { name: 'file', label: 'Photo', type: 'file' }], async d => {
      const photo = { id: uid(), eventId: S.events.find(e => e.title === d.event)?.id, cap: d.cap, src: await
        shrink(d.file, 900) };
      S.photos.push(photo);
      if (save()) return true;
      S.photos.pop();
      return false;
    });
  },
  site: () => isAdmin() && ask('College info', [['name', 'College name'], ['tagline', 'Home page headline'], ['about', 'About']]
    .map(([name, label]) => ({ name, label, value: S.site[name], optional: true })),
    d => { Object.assign(S.site, d); return save(); }),
  certdesign: () => isAdmin() && ask('Certificate design', [['org', 'College name'], ['title', 'Title'],
    ['body', 'Wording: use {name}, {event}, {date}'], ['s1n', 'Signatory 1'], ['s1t', 'Signatory 1 designation'],
    ['s2n', 'Signatory 2'], ['s2t', 'Signatory 2 designation']]
    .map(([name, label]) => ({ name, label, value: S.cert[name], optional: true })),
    d => {
      for (const k in d) if (!d[k]) delete d[k];
      S.cert = { color: S.cert.color || '#1d4ed8', ...d };
      return save();
    }),
  showcert: showCertificate,
  certclose: () => $('cert').close(),
  certsave: () => $('cv').toBlob(b => b && download(certName, b)),
  csv: () => isAdmin() && exportCsv(),
  backup: () => isAdmin() && download(`club-portal-backup-${today()}.json`, new Blob([JSON.stringify(S)], { type: 'application/json' })),
  restore: () => isAdmin() && restore()
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b) ACTIONS[b.dataset.act](b.dataset.arg);
});
function filterList() {
  const q = $('find')?.value.toLowerCase() || '', club = $('fclub')?.value || '', when = $('fwhen')?.value || ''; document.querySelectorAll('#main tbody tr, #main article').forEach(el => {
    const ev = S.events.find(x => x.id === el.querySelector('[data-act=detail]')?.dataset.arg);
    el.hidden = !el.textContent.toLowerCase().includes(q) || (ev && club && ev.club !== club) ||
      (ev && when && (ev.date >= today() ? 'Upcoming' : 'Completed') !== when);
  });
}
document.addEventListener('input', e => {
  if (['find', 'fclub', 'fwhen'].includes(e.target.id)) filterList();
  if (['accent', 'size'].includes(e.target.id)) {
    localStorage.setItem('ch_look', JSON.stringify({ ...read('ch_look', {}), [e.target.id]: e.target.value }));
    applyLook();
  }
});
// Buttons inside the information window that open a form close the window first.
document.addEventListener('click', e => { if (e.target.closest('#info [data-act=feedback], #info [data-act=poster]')) $('info').close(); }, true);
/* sign out after 30 minutes without activity */
let lastActive = Date.now();
['click', 'keydown', 'touchstart'].forEach(t => addEventListener(t, () => { lastActive = Date.now(); }, { passive: true
  }));
setInterval(() => {
  if (!me || Date.now() - lastActive < 1800000) return;
  signIn(null);
  $('dlg').close();
  $('info').close();
  ACTIONS.tab('home');
}, 30000);
try { document.documentElement.dataset.theme = localStorage.getItem('ch_theme') || 'light'; } catch {} applyLook();
render();
if (!college) collegePicker();
