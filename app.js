import { abbreviationMatches, noteContains } from './match.js';

// ---------- State ----------
let TERMS = [], NOTES = [], BY = {}, CATS = [];
let view = 'home', S = null, filter = 'All', query = '';
const app = document.getElementById('app');

// ---------- Storage (this device only, with in-memory fallback) ----------
const KEY = 'clinical-notes-recall-v1';
const DAY = 86400000;
let MEM = {};
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || MEM; } catch { return MEM; } };
const store = (v) => { MEM = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
const blank = () => ({ n: 0, streak: 0, ease: 2.5, interval: 0, due: 0, miss: 0 });
const rec = (id) => load()[id] || blank();

// SM-2 style scheduling. Missed items come back after ~10 minutes.
function grade(id, q) {
  const all = load(), o = all[id] || blank();
  let { streak, ease, interval } = o;
  if (q < 3) { streak = 0; interval = 0; o.miss = (o.miss || 0) + 1; }
  else {
    streak++;
    interval = streak === 1 ? 1 : streak === 2 ? 3 : Math.round(Math.max(4, interval * ease));
    ease = Math.max(1.3, ease + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  }
  all[id] = { ...o, n: o.n + 1, streak, ease, interval, due: Date.now() + (q < 3 ? 10 * 60000 : interval * DAY) };
  store(all);
}
const pct = (t) => Math.min(100, Math.round((rec(t.id).streak / 4) * 100));
const level = (t) => { const r = rec(t.id); return !r.n ? 'New' : r.streak < 1 ? 'Learning' : r.streak < 3 ? 'Developing' : r.streak < 4 ? 'Strong' : 'Mastered'; };
const overall = () => Math.round(TERMS.reduce((s, t) => s + pct(t), 0) / (TERMS.length || 1));
const due = () => TERMS.filter((t) => rec(t.id).due <= Date.now())
  .sort((a, b) => rec(a.id).streak - rec(b.id).streak || rec(a.id).n - rec(b.id).n);

// ---------- Helpers ----------
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const hasA = (t) => t.abbreviations.length > 0;
const abbr = (t) => t.abbreviations.join(' or ');
const KEYS = ['/', 'Â', 'Ⓗ', '↑', '↓', '1st', '2nd'];
const keyStrip = () => `<div class="keys" aria-label="Insert symbol">${KEYS.map((k) => `<button type="button" data-ins="${esc(k)}">${esc(k)}</button>`).join('')}</div>`;
const termLine = (t) => `${esc(t.term)}${hasA(t) ? ` · <span class="abbr">${esc(abbr(t))}</span>` : ''}`;

// ---------- Views ----------
const tile = (mode, tag, title, copy) => `<button class="tile" data-start="${mode}"><i>${tag}</i><strong>${title}</strong><span>${copy}</span></button>`;
const MODES = () =>
  tile('write', 'Write', 'Write the shorthand', 'See the term, type the abbreviation you’d put in the notes.') +
  tile('read', 'Read', 'Read the shorthand', 'See an abbreviation, recall exactly what it means.') +
  tile('note', 'Notes', 'Note-writing drill', 'Turn a plain-English treatment into a proper clinical note.') +
  tile('decode', 'Decode', 'Decode a note', 'Read a shorthand note back in full.') +
  tile('name', 'Terms', 'Name the term', 'From a description, recall the clinical term.') +
  tile('weak', 'Weak', 'Weakest first', 'Drill what you keep missing.');

function home() {
  const d = due().length, m = TERMS.filter((t) => level(t) === 'Mastered').length;
  return `<section class="hero"><h1>${d} terms ready to practise</h1><p>A short mix of shorthand recall and one or two real-style notes to write.</p><button class="btn pri" data-start="daily">Start today’s session →</button></section>
  <div class="stats"><div class="stat"><strong>${overall()}%</strong><span>overall</span></div><div class="stat"><strong>${m}</strong><span>mastered</span></div><div class="stat"><strong>${TERMS.length}</strong><span>terms</span></div></div>
  <h2>Quick practice</h2><div class="modes">${MODES()}</div>
  <p class="note-src">Content from the clinic’s “Clinical Abbreviations and Terminology” sheet. Progress is saved on this device only.</p>`;
}
const practice = () => `<h1>Practise the notes, not just the words</h1><p class="muted">Each answer feeds your schedule — missed items come back within minutes, known ones drift out to days and weeks.</p><div class="modes">${MODES()}</div>`;

function rows() {
  const q = query.toLowerCase();
  const list = TERMS.filter((t) => (filter === 'All' || t.category === filter) && (!q || `${t.term} ${abbr(t)} ${t.description}`.toLowerCase().includes(q)));
  return list.length
    ? list.map((t) => `<button class="item" data-one="${t.id}"><strong>${termLine(t)}</strong><em>${level(t)}</em>${t.description ? `<small>${esc(t.description)}</small>` : ''}</button>`).join('')
    : '<p class="muted">Nothing matches that search.</p>';
}
const library = () => `<h1>All ${TERMS.length} terms</h1><input type="search" id="q" placeholder="Search term, abbreviation or meaning…" value="${esc(query)}" aria-label="Search"><div class="filters">${['All', ...CATS].map((c) => `<button data-cat="${esc(c)}" class="${c === filter ? 'on' : ''}">${esc(c)}</button>`).join('')}</div><div id="list">${rows()}</div>`;

function progress() {
  const missed = TERMS.filter((t) => rec(t.id).miss).sort((a, b) => rec(b.id).miss - rec(a.id).miss).slice(0, 8);
  const seen = TERMS.filter((t) => rec(t.id).n).length;
  return `<h1>${overall()}% overall</h1><p class="muted">${seen} of ${TERMS.length} terms practised.</p><h2>By section</h2>
  ${CATS.map((c) => { const set = TERMS.filter((t) => t.category === c), p = Math.round(set.reduce((n, t) => n + pct(t), 0) / set.length); return `<div class="prow"><header><span>${esc(c)}</span><b>${p}%</b></header><div class="bar"><i style="width:${p}%"></i></div></div>`; }).join('')}
  <h2>Most missed</h2>${missed.length ? missed.map((t) => `<button class="item" data-one="${t.id}"><strong>${termLine(t)}</strong><em>missed ${rec(t.id).miss}×</em></button>`).join('') : '<p class="muted">Nothing missed yet.</p>'}
  <div class="row" style="margin-top:24px"><button class="btn" id="reset">Reset progress</button></div><div id="confirm"></div>`;
}

// ---------- Sessions ----------
const kindFor = (t) => (hasA(t) ? (Math.random() < 0.55 ? 'write' : 'read') : 'name');
function start(mode, one) {
  let q = [];
  if (one) { const t = BY[one]; q = hasA(t) ? [{ k: 'write', t }, { k: 'read', t }] : [{ k: 'name', t }]; }
  else if (mode === 'daily') {
    let pool = due().slice(0, 10);
    if (!pool.length) pool = shuffle(TERMS).slice(0, 10);
    q = pool.map((t) => ({ k: kindFor(t), t }));
    const ns = shuffle(NOTES).slice(0, 2);
    if (ns[0]) q.splice(4, 0, { k: 'note', s: ns[0] });
    if (ns[1]) q.push({ k: 'note', s: ns[1] });
  }
  else if (mode === 'write' || mode === 'read') q = shuffle(TERMS.filter(hasA)).sort((a, b) => rec(a.id).streak - rec(b.id).streak).slice(0, 10).map((t) => ({ k: mode, t }));
  else if (mode === 'name') q = shuffle(TERMS.filter((t) => t.description)).slice(0, 10).map((t) => ({ k: 'name', t }));
  else if (mode === 'note' || mode === 'decode') q = shuffle(NOTES).slice(0, 5).map((s) => ({ k: mode, s }));
  else if (mode === 'weak') q = [...TERMS].sort((a, b) => rec(b.id).miss - rec(a.id).miss || rec(a.id).streak - rec(b.id).streak).slice(0, 10).map((t) => ({ k: kindFor(t), t }));
  S = { q, ix: 0, ok: 0, state: {} };
  view = 'study';
  render();
}

const head = () => `<div class="lbl">${S.ix + 1} of ${S.q.length}</div><div class="prog"><i style="width:${(S.ix / S.q.length) * 100}%"></i></div>`;
const gradeBtns = `<div class="grade"><button class="btn" data-g="1">Missed</button><button class="btn" data-g="3">Hard</button><button class="btn" data-g="4">Good</button><button class="btn" data-g="5">Easy</button></div>`;
const revealBtn = `<div class="row"><button class="btn pri" data-show>Reveal</button></div>`;
const nextBtn = `<div class="row" style="margin-top:14px"><button class="btn pri" data-next>Next →</button></div>`;

function study() {
  if (S.ix >= S.q.length) return summary();
  const c = S.q[S.ix], st = S.state, t = c.t, s = c.s;
  if (c.k === 'write') return head() + `<div class="card"><div class="lbl">Write the shorthand for</div><div class="q">${esc(t.term)}</div>${t.description ? `<p class="muted">${esc(t.description)}</p>` : ''}
    ${st.checked
      ? `<div class="res ${st.right ? 'ok' : 'bad'}">${st.right ? 'Correct' : st.val ? `Not quite — you wrote “${esc(st.val)}”` : 'Here’s the answer'}</div><div class="ans">Shorthand: <span class="abbr">${esc(abbr(t))}</span></div>${nextBtn}`
      : `<form id="f"><input type="text" id="in" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Type the abbreviation" aria-label="Abbreviation">${keyStrip()}<div class="row"><button class="btn pri">Check</button><button class="btn" type="button" data-giveup>Show me</button></div></form>`}</div>`;
  if (c.k === 'read') return head() + `<div class="card"><div class="lbl">What does this mean in a note?</div><div class="q"><span class="abbr">${esc(abbr(t))}</span></div>
    ${st.shown ? `<div class="ans"><div class="q" style="font-size:24px">${esc(t.term)}</div>${t.description ? `<p class="muted">${esc(t.description)}</p>` : ''}</div>${gradeBtns}` : revealBtn}</div>`;
  if (c.k === 'name') return head() + `<div class="card"><div class="lbl">Name the clinical term</div><div class="q" style="font-size:24px">${esc(t.description)}</div>
    ${st.shown ? `<div class="ans"><div class="q" style="font-size:26px">${termLine(t)}</div></div>${gradeBtns}` : revealBtn}</div>`;
  if (c.k === 'note') return head() + `<div class="card"><div class="lbl">Write this as a clinical note</div><p style="font-size:19px;font-weight:600;margin:6px 0 14px">${esc(s.plain)}</p>
    ${st.checked
      ? `<div class="lbl">Your note</div><div class="model">${esc(st.val || '—')}</div><ul class="hits">${s.uses.map((id) => { const u = BY[id], h = st.hits[id]; return `<li><span>${esc(u.term)}</span><b class="${h ? 'y' : 'n'}">${h ? '✓' : '✗'} ${esc(abbr(u))}</b></li>`; }).join('')}</ul><div class="lbl">Model note</div><div class="model">${esc(s.shorthand)}</div>${nextBtn}`
      : `<form id="f"><textarea id="in" autocapitalize="characters" spellcheck="false" placeholder="e.g. B/F CNF…" aria-label="Your note"></textarea>${keyStrip()}<div class="row"><button class="btn pri">Check note</button></div></form>`}</div>`;
  if (c.k === 'decode') return head() + `<div class="card"><div class="lbl">Read this note back in full</div><div class="model" style="font-size:20px">${esc(s.shorthand)}</div>
    ${st.shown ? `<div class="ans"><p style="font-size:18px;font-weight:600">${esc(s.plain)}</p><ul class="hits">${s.uses.map((id) => `<li><b>${esc(abbr(BY[id]))}</b><span>${esc(BY[id].term)}</span></li>`).join('')}</ul></div>${gradeBtns}` : revealBtn}</div>`;
  return '';
}
const summary = () => `<div class="card"><div class="lbl">Session complete</div><div class="q">${S.ok} of ${S.q.length} solid</div><p class="muted">Missed items come back in about ten minutes; the rest are scheduled further out.</p><div class="row"><button class="btn pri" data-start="daily">Another session</button><button class="btn" data-v="home">Done</button></div></div>`;

// ---------- Render & events ----------
function render() {
  app.innerHTML = view === 'study' ? study() : view === 'practice' ? practice() : view === 'library' ? library() : view === 'progress' ? progress() : home();
  document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('on', b.dataset.v === view));
  document.getElementById('in')?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
const advance = () => { S.ix++; S.state = {}; render(); };

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.v) { view = b.dataset.v; S = null; return render(); }
  if (b.dataset.start) return start(b.dataset.start);
  if (b.dataset.one) return start(null, b.dataset.one);
  if (b.dataset.cat) { filter = b.dataset.cat; return render(); }
  if (b.dataset.ins) {
    const i = document.getElementById('in');
    if (!i) return;
    const p = i.selectionStart ?? i.value.length;
    i.value = i.value.slice(0, p) + b.dataset.ins + i.value.slice(i.selectionEnd ?? p);
    i.focus();
    i.selectionStart = i.selectionEnd = p + b.dataset.ins.length;
    return;
  }
  if (b.id === 'reset') {
    document.getElementById('confirm').innerHTML = `<div class="res bad">Clear all progress on this device?<div class="row" style="margin-top:10px"><button class="btn" id="yes">Yes, reset</button><button class="btn" data-v="progress">Cancel</button></div></div>`;
    return;
  }
  if (b.id === 'yes') { store({}); return render(); }
  if (!S) return;
  const c = S.q[S.ix];
  if ('show' in b.dataset) { S.state.shown = true; return render(); }
  if ('giveup' in b.dataset) { grade(c.t.id, 1); S.state = { checked: true, right: false, val: '' }; return render(); }
  if ('next' in b.dataset) return advance();
  if (b.dataset.g) {
    const g = +b.dataset.g;
    if (g >= 4) S.ok++;
    if (c.k === 'decode') c.s.uses.forEach((id) => grade(id, g)); else grade(c.t.id, g);
    advance();
  }
});

document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!S) return;
  const c = S.q[S.ix], val = document.getElementById('in').value.trim();
  if (c.k === 'write') {
    const right = abbreviationMatches(val, c.t);
    grade(c.t.id, right ? 4 : 1);
    if (right) S.ok++;
    S.state = { checked: true, right, val };
  }
  if (c.k === 'note') {
    const hits = {};
    for (const id of c.s.uses) { hits[id] = noteContains(val, BY[id]); grade(id, hits[id] ? 4 : 1); }
    if (c.s.uses.every((id) => hits[id])) S.ok++;
    S.state = { checked: true, hits, val };
  }
  render();
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'q') { query = e.target.value; document.getElementById('list').innerHTML = rows(); }
});

// ---------- Boot ----------
fetch('data.json')
  .then((r) => r.json())
  .then((data) => {
    TERMS = data.terms;
    NOTES = data.notes;
    BY = Object.fromEntries(TERMS.map((t) => [t.id, t]));
    CATS = [...new Set(TERMS.map((t) => t.category))];
    render();
  })
  .catch(() => { app.innerHTML = '<p class="muted">Couldn’t load the term list. Check your connection and reload.</p>'; });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
