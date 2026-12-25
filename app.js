// Dodo Vokabeln – Logik
const $ = (s) => document.querySelector(s);
const STORE = 'dodo-vokabeln-v1';
const DAY = 86400000;
// Läuft die Seite in der iPhone-App (Xcode-Projekt in ios/)? Dann gibt es eine Brücke zur nativen Seite.
const NATIVE = window.webkit?.messageHandlers?.dodo || null;

// Wiederholungsplan (Leitner-System): Stufe → Tage bis zur nächsten Abfrage
const INTERVALS = [0, 1, 3, 7, 14, 30, 90];
const STAGE_LABEL = ['sofort', '1 Tag', '3 Tage', '1 Wo.', '2 Wo.', '1 Mon.', '3 Mon.'];
const STAGE_COLOR = ['#B8B0A0', '#FF7A7A', '#FF9F43', '#FFC94A', '#7BD88F', '#3CC46B', '#7C5CFF'];
const MAX_STAGE = INTERVALS.length - 1;
const SESSION_SIZE = 15;
const SOURCES = [
  ['film', 'film', 'Film/Serie'], ['music', 'music', 'Musik'], ['book', 'book', 'Buch'],
  ['news', 'news', 'Artikel'], ['talk', 'chat', 'Gespräch'], ['other', 'sparkle', 'Sonstiges'],
];
// Icon aus dem SVG-Sprite in index.html
const ic = (name) => `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const sourceIcon = (k) => ic((SOURCES.find((s) => s[0] === k) || SOURCES[5])[1]);

// ---------- Speicher ----------
let state = load();
function load() {
  try { return { ...defaults(), ...JSON.parse(localStorage.getItem(STORE)) }; } catch { return defaults(); }
}
function defaults() { return { words: [], xp: 0, streak: 0, lastDay: null, reminder: '19:00' }; }
function save() {
  localStorage.setItem(STORE, JSON.stringify(state));
  const due = dueWords().length;
  if ('setAppBadge' in navigator) (due ? navigator.setAppBadge(due) : navigator.clearAppBadge()).catch(() => {});
  if (NATIVE) scheduleNative();
  if (state.push) syncPush();
}

// ---------- Datum ----------
const startOfDay = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const isDue = (w) => w.due <= Date.now();
const dueWords = () => state.words.filter(isDue).sort((a, b) => a.due - b.due);
function currentStreak() {
  if (!state.lastDay) return 0;
  const today = dayKey(), yesterday = dayKey(Date.now() - DAY);
  return state.lastDay === today || state.lastDay === yesterday ? state.streak : 0;
}
function relDue(w) {
  if (isDue(w)) return 'heute fällig';
  const days = Math.round((startOfDay(w.due) - startOfDay()) / DAY);
  if (days === 1) return 'morgen';
  if (days < 30) return `in ${days} Tagen`;
  return new Date(w.due).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
}

// ---------- Navigation ----------
function show(view) {
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === view));
  // Auf „Neues Wort“ wird das ＋ zum Speichern-Knopf
  const add = $('.tab-add');
  add.classList.toggle('is-save', view === 'add');
  add.setAttribute('aria-label', view === 'add' ? 'Wort speichern' : 'Wort hinzufügen');
  moveLens(true);
  window.scrollTo(0, 0);
  if (view === 'home') renderHome();
  if (view === 'list') renderList();
  if (view === 'add') setTimeout(() => $('#in-source').focus(), 50);
}
document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
  if (t.classList.contains('is-save')) {
    if (!$('#btn-save').disabled) $('#btn-save').click();
    else { toast($('#in-source').value.trim() ? 'Warte kurz auf die Übersetzung' : 'Tipp zuerst ein Wort ein'); $('#in-source').focus(); }
    return;
  }
  show(t.dataset.view);
}));

// Glaslinse unter den aktiven Tab schieben
function moveLens(animate) {
  const pill = $('.tab-pill'), lens = $('.tab-lens'), tab = pill.querySelector('.tab.active');
  lens.style.opacity = tab ? 1 : 0;
  if (!tab) return;
  if (!animate) lens.style.transition = 'none';
  lens.style.width = `${tab.offsetWidth}px`;
  lens.style.transform = `translateX(${tab.offsetLeft}px)`;
  if (!animate) { lens.offsetWidth; lens.style.transition = ''; }
  else { pill.classList.remove('stretch'); pill.offsetWidth; pill.classList.add('stretch'); }
}
window.addEventListener('resize', () => moveLens(false));
requestAnimationFrame(() => moveLens(false));

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), 2200);
}

// ---------- Home ----------
function renderHome() {
  const due = dueWords().length, total = state.words.length;
  $('#streak').textContent = currentStreak();
  $('#xp').textContent = state.xp;
  $('#due-count').textContent = due;
  $('#stat-total').textContent = total;
  $('#stat-new').textContent = state.words.filter((w) => w.stage === 0).length;
  $('#stat-known').textContent = state.words.filter((w) => w.stage >= 5).length;

  let pose, msg;
  const hour = new Date().getHours();
  if (!total) { msg = 'Hi, ich bin Dodo! Hast du heute ein neues Wort aufgeschnappt?'; pose = 'welcome'; }
  else if (due) {
    msg = due === 1 ? 'Ein Wort wartet auf dich. Das schaffst du in 30 Sekunden!' : `${due} Wörter warten auf dich. Los geht's!`;
    pose = currentStreak() >= 3 ? 'fire' : 'cards';
  } else if (hour >= 22 || hour < 6) { msg = 'Alles erledigt. Gute Nacht, bis morgen!'; pose = 'sleep'; }
  else { msg = 'Alles erledigt für heute. Ich bin stolz auf dich!'; pose = 'dance'; }
  $('#home-bubble').textContent = msg;
  $('#home-dodo').innerHTML = dodoImg(pose);

  $('#today').classList.toggle('all-done', total > 0 && !due);
  const allDone = total > 0 && !due;
  $('#today-label').textContent = !total ? 'Los geht\'s' : allDone ? 'Heute' : 'Heute fällig';
  $('#due-count').innerHTML = allDone ? ic('check') : due;
  $('#due-unit').textContent = allDone ? 'alles erledigt' : due === 1 ? 'Wort' : 'Wörter';
  const pct = total ? Math.round((state.words.reduce((s, w) => s + w.stage, 0) / (total * MAX_STAGE)) * 100) : 0;
  $('#ring-pct').textContent = `${pct}%`;
  $('#ring-bar').style.strokeDashoffset = 163.4 * (1 - pct / 100);
  $('#btn-practice').hidden = !(total && due);
  $('#btn-learn').innerHTML = due ? `${ic('play')}<span>Jetzt lernen</span>`
    : total ? `${ic('repeat')}<span>Nochmal üben</span>` : `${ic('plus')}<span>Erstes Wort hinzufügen</span>`;

  $('#plan').innerHTML = INTERVALS.map((_, i) => {
    const n = state.words.filter((w) => w.stage === i).length;
    return `<div class="plan-step">
      <div class="plan-box" style="background:${STAGE_COLOR[i]}">${n}<small>${i === 0 ? 'Neu' : 'St. ' + i}</small></div>
      <div class="plan-when">${i === 0 ? 'sofort' : STAGE_LABEL[i]}</div></div>`;
  }).join('');
  $('#reminder-time').value = state.reminder;
}
$('#btn-practice').addEventListener('click', () => startSession(true));
$('#btn-learn').addEventListener('click', () => {
  if (dueWords().length) startSession();
  else if (state.words.length) startSession(true);
  else show('add');
});

// ---------- Übersetzen ----------
let dir = { from: 'en', to: 'de' };
let source = 'film';
const LANG_NAME = { en: 'Englisch', de: 'Deutsch' };
const SPEECH_LANG = { en: 'en-US', de: 'de-DE' };

function renderDir() {
  $('#dir-from').textContent = LANG_NAME[dir.from];
  $('#dir-to').textContent = LANG_NAME[dir.to];
  $('#in-source').placeholder = dir.from === 'en' ? 'English word or phrase …' : 'Deutsches Wort eingeben …';
  $('#result-label').textContent = `Übersetzung ins ${LANG_NAME[dir.to]}e`;
}
$('#btn-swap').addEventListener('click', () => {
  const src = $('#in-source').value, tgt = $('#in-target').value;
  dir = { from: dir.to, to: dir.from };
  renderDir();
  if (tgt) { $('#in-source').value = tgt; $('#in-target').value = src; }
  updateSaveBtn();
});

async function translate(text, from, to) {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${from}|${to}`;
  const res = await fetch(url);
  const data = await res.json();
  const main = data.responseData?.translatedText || '';
  if (data.responseStatus !== 200 || /MYMEMORY WARNING|QUERY LENGTH/i.test(main)) throw new Error(main || 'Fehler');
  const lowerSrc = text === text.toLowerCase();
  const fix = (s) => {
    s = s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim().replace(/[.!]$/, '');
    // Englisch klein lassen, deutsche Nomen behalten ihren Großbuchstaben
    if (lowerSrc && to === 'en') s = s.charAt(0).toLowerCase() + s.slice(1);
    return s;
  };
  const seen = new Set();
  const all = [main, ...(data.matches || []).filter((m) => Number(m.quality) >= 50).map((m) => m.translation)]
    .map(fix)
    .filter((s) => s && s.length < 60 && s.toLowerCase() !== text.toLowerCase())
    .filter((s) => !/[“”"?¿]/.test(s) && s.split(/\s+/).length <= text.split(/\s+/).length + 2)
    .filter((s) => (seen.has(s.toLowerCase()) ? false : seen.add(s.toLowerCase())));
  return all.slice(0, 5);
}

let tTimer, tSeq = 0;
$('#in-source').addEventListener('input', (e) => {
  const text = e.target.value.trim();
  // Umlaute verraten Deutsch → Richtung automatisch umstellen
  if (/[äöüß]/i.test(text) && dir.from === 'en') { dir = { from: 'de', to: 'en' }; renderDir(); }
  clearTimeout(tTimer);
  if (!text) { $('#in-target').value = ''; $('#alts').innerHTML = ''; updateSaveBtn(); return; }
  tTimer = setTimeout(() => runTranslate(text), 450);
  updateSaveBtn();
});
async function runTranslate(text) {
  const seq = ++tSeq;
  $('#loader').hidden = false;
  try {
    const list = await translate(text, dir.from, dir.to);
    if (seq !== tSeq) return;
    $('#in-target').value = list[0] || '';
    $('#alts').innerHTML = list.map((s, i) => `<button class="chip ${i === 0 ? 'on' : ''}" data-v="${esc(s)}">${esc(s)}</button>`).join('');
  } catch {
    if (seq === tSeq) toast('Keine Übersetzung gefunden. Trag sie einfach selbst ein.');
  } finally {
    if (seq === tSeq) $('#loader').hidden = true;
    updateSaveBtn();
  }
}
$('#alts').addEventListener('click', (e) => {
  const c = e.target.closest('.chip'); if (!c) return;
  const v = c.dataset.v;
  $('#alts').querySelectorAll('.chip').forEach((x) => x.classList.remove('on'));
  c.classList.add('on');
  $('#in-target').value = v;
  updateSaveBtn();
});
$('#in-target').addEventListener('input', updateSaveBtn);
function updateSaveBtn() {
  const ready = !!($('#in-source').value.trim() && $('#in-target').value.trim());
  $('#btn-save').disabled = !ready;
  $('.tab-add').classList.toggle('ready', ready);
}

$('#source-chips').innerHTML = SOURCES.map(([k, i, l]) => `<button class="chip ${k === source ? 'on' : ''}" data-k="${k}">${ic(i)}${l}</button>`).join('');
$('#source-chips').addEventListener('click', (e) => {
  const c = e.target.closest('.chip'); if (!c) return;
  source = c.dataset.k;
  $('#source-chips').querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === c));
});

$('#btn-save').addEventListener('click', () => {
  const a = $('#in-source').value.trim(), b = $('#in-target').value.trim();
  const en = dir.from === 'en' ? a : b, de = dir.from === 'en' ? b : a;
  if (state.words.some((w) => w.en.toLowerCase() === en.toLowerCase())) { toast(`„${en}“ ist schon in deiner Liste`); return; }
  state.words.unshift({
    id: crypto.randomUUID?.() || String(Date.now() + Math.random()),
    en, de, source, note: $('#in-note').value.trim(),
    stage: 0, due: Date.now(), created: Date.now(), reviews: 0, correct: 0,
  });
  save();
  const note = $('#in-note').value.trim();
  $('#in-source').value = ''; $('#in-target').value = ''; $('#in-note').value = ''; $('#alts').innerHTML = '';
  updateSaveBtn();
  showSaved(en, de, source, note);
});

// ---------- Gespeichert-Bildschirm ----------
const MILESTONES = { 1: 'Dein erstes Wort! So fängt jeder Wortschatz an.', 10: '10 Wörter gesammelt. Stark!', 25: '25 Wörter! Du bist richtig dran.', 50: '50 Wörter! Dodo ist beeindruckt.', 100: '100 Wörter! Das ist ein echter Wortschatz.' };
function showSaved(en, de, src, note) {
  document.activeElement?.blur();
  const n = state.words.length;
  const [, icon, label] = SOURCES.find((s) => s[0] === src) || SOURCES[5];
  $('#saved-dodo').innerHTML = dodoImg(MILESTONES[n] ? 'trophy' : dodoPick('thumbs', 'excited', 'laugh'), 'pop');
  $('#saved-title').textContent = MILESTONES[n] ? 'Meilenstein!' : 'Gespeichert!';
  $('#saved-en').textContent = en;
  $('#saved-de').textContent = de;
  $('#saved-src').innerHTML = `${ic(icon)}${esc(note || label)}`;
  $('#saved-info').textContent = MILESTONES[n] || dodoPick('Ab in deine Sammlung!', 'Wieder ein Wort mehr. Weiter so!', 'Gut aufgepasst!');
  $('#saved-when').textContent = 'Heute';
  $('#saved-count').textContent = `${n} ${n === 1 ? 'Wort' : 'Wörter'}`;
  $('#saved-say').onclick = () => speak(en, 'en');
  $('#saved').hidden = false;
  requestAnimationFrame(() => $('#saved').classList.add('open'));
  if (MILESTONES[n]) confetti();
  $('#saved-more').focus({ preventScroll: true });
}
function hideSaved(next) {
  const el = $('#saved');
  el.classList.remove('open');
  setTimeout(() => { el.hidden = true; next?.(); }, 300);
}
$('#saved-more').addEventListener('click', () => hideSaved(() => $('#in-source').focus()));
$('#saved-learn').addEventListener('click', () => hideSaved(startSession));
$('#saved-close').addEventListener('click', () => hideSaved());
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#saved').hidden) hideSaved(); });

// ---------- Sprache: Vorlesen & Einsprechen ----------
function speak(text, lang = 'en') {
  if (!('speechSynthesis' in window) || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = SPEECH_LANG[lang]; u.rate = 0.9;
  speechSynthesis.speak(u);
}
$('#btn-speak-src').addEventListener('click', () => speak($('#in-source').value, dir.from));

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
$('#btn-mic').addEventListener('click', () => {
  if (!Recognition) { toast('Tipp: Nutze das Mikrofon auf deiner iPhone-Tastatur zum Diktieren.'); $('#in-source').focus(); return; }
  if (rec) { rec.stop(); return; }
  rec = new Recognition();
  rec.lang = SPEECH_LANG[dir.from];
  rec.interimResults = true;
  rec.onresult = (e) => {
    const text = Array.from(e.results).map((r) => r[0].transcript).join('');
    $('#in-source').value = text.replace(/[.!?]$/, '');
    $('#in-source').dispatchEvent(new Event('input'));
  };
  rec.onerror = (e) => { if (e.error === 'not-allowed') toast('Bitte erlaube den Mikrofonzugriff.'); };
  rec.onend = () => { $('#btn-mic').classList.remove('listening'); $('#add-dodo').innerHTML = dodoImg('listen'); rec = null; };
  $('#btn-mic').classList.add('listening');
  $('#add-dodo').innerHTML = dodoImg('sing');
  rec.start();
});

// ---------- Liste ----------
function renderList() {
  const q = $('#in-search').value.trim().toLowerCase();
  const words = state.words.filter((w) => !q || `${w.en} ${w.de} ${w.note}`.toLowerCase().includes(q));
  $('#list-count').textContent = state.words.length;
  $('#wordlist').innerHTML = words.map((w) => `
    <li class="word" data-id="${w.id}">
      <span class="src">${sourceIcon(w.source)}</span>
      <div class="txt"><div class="en">${esc(w.en)}</div><div class="de">${esc(w.de)}${w.note ? ' · ' + esc(w.note) : ''}</div></div>
      <div class="lvl"><div class="lvl-dots">${INTERVALS.slice(1).map((_, i) => `<i class="${i < w.stage ? 'on' : ''}"></i>`).join('')}</div>${relDue(w)}</div>
    </li>`).join('');
  const empty = $('#list-empty');
  empty.hidden = words.length > 0;
  empty.innerHTML = state.words.length
    ? `${dodoImg('think')}Nichts gefunden.`
    : `${dodoImg('read')}Noch keine Wörter. Tipp unten auf ＋ und füg dein erstes hinzu!`;
}
$('#in-search').addEventListener('input', renderList);

let editing = null;
$('#wordlist').addEventListener('click', (e) => {
  const li = e.target.closest('.word'); if (!li) return;
  editing = state.words.find((w) => w.id === li.dataset.id);
  $('#ed-en').value = editing.en; $('#ed-de').value = editing.de; $('#ed-note').value = editing.note || '';
  $('#ed-info').textContent = `${editing.stage === 0 ? 'Neu' : 'Stufe ' + editing.stage} · nächste Abfrage ${relDue(editing)} · ${editing.correct}/${editing.reviews} richtig`;
  $('#sheet').hidden = false;
});
const closeSheet = () => { $('#sheet').hidden = true; editing = null; };
$('#ed-cancel').addEventListener('click', closeSheet);
$('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') closeSheet(); });
$('#ed-save').addEventListener('click', () => {
  Object.assign(editing, { en: $('#ed-en').value.trim() || editing.en, de: $('#ed-de').value.trim() || editing.de, note: $('#ed-note').value.trim() });
  save(); closeSheet(); renderList();
});
$('#ed-reset').addEventListener('click', () => {
  Object.assign(editing, { stage: 0, due: Date.now() }); save(); closeSheet(); renderList(); toast('Wort ist wieder fällig');
});
$('#ed-delete').addEventListener('click', () => {
  if (!confirm(`„${editing.en}“ wirklich löschen?`)) return;
  state.words = state.words.filter((w) => w !== editing); save(); closeSheet(); renderList();
});

// ---------- Lernen ----------
let S = null; // aktuelle Lerneinheit

// Freies Üben: so oft man will, ohne den Wiederholungsplan zu verändern.
// Zuerst die wackligen Wörter (niedrige Stufe, oft falsch), dann gemischt.
function practiceWords() {
  const weak = (w) => w.stage * 2 + (w.reviews ? (w.correct / w.reviews) * 3 : 1.5) + Math.random() * 2.5;
  return [...state.words].sort((x, y) => weak(x) - weak(y)).slice(0, SESSION_SIZE).sort(() => Math.random() - 0.5);
}
function startSession(practice = false, words = null) {
  const queue = words ? words.slice().sort(() => Math.random() - 0.5) : practice ? practiceWords() : dueWords().slice(0, SESSION_SIZE);
  if (!queue.length) return;
  S = { practice, words: queue.slice(), queue: queue.map((w) => ({ w, retry: false })), total: queue.length, done: 0, firstTry: 0, xp: 0, graded: new Set() };
  $('#learn').classList.toggle('practice', practice);
  $('#learn').hidden = false;
  document.body.style.overflow = 'hidden';
  nextCard();
}
$('#btn-quit').addEventListener('click', () => {
  if (S && S.done < S.total && !confirm('Lerneinheit beenden? Dein Fortschritt bis hier ist gespeichert.')) return;
  endLearn();
});
function endLearn() {
  $('#learn').hidden = true; document.body.style.overflow = ''; S = null; show('home');
}

function pickType(w) {
  const enough = state.words.length >= 4;
  if (w.stage <= 1) return enough ? 'choice' : 'flip';
  if (w.stage <= 3) return enough && Math.random() < 0.5 ? 'choice' : 'type';
  return Math.random() < 0.7 ? 'type' : 'flip';
}
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function nextCard() {
  $('#progress').style.width = `${(S.done / S.total) * 100}%`;
  if (!S.queue.length) return finish();
  const item = S.queue[0];
  const w = item.w;
  const type = item.retry ? (state.words.length >= 4 ? 'choice' : 'flip') : pickType(w);
  const toEn = type === 'type' ? true : Math.random() < 0.5; // Frage auf Deutsch → Antwort Englisch
  const ask = toEn ? w.de : w.en, answer = toEn ? w.en : w.de;
  const askLang = toEn ? 'de' : 'en';
  S.cur = { item, type, answer, ask, askLang, toEn };

  const foot = $('#learn-foot');
  foot.className = 'learn-foot';
  const ctx = w.note ? `<span class="context">${sourceIcon(w.source)} ${esc(w.note)}</span>` : '';
  const prompt = (pose) => `<div class="ex-prompt">${dodoImg(pose)}<div class="bubble"><div>${esc(ask)}${ctx}</div>
    ${askLang === 'en' ? `<button class="say" data-say="${esc(ask)}" aria-label="Vorlesen">${ic('speaker')}</button>` : ''}</div></div>`;

  if (type === 'choice') {
    const pool = shuffle(state.words.filter((x) => x.id !== w.id)).slice(0, 3).map((x) => (toEn ? x.en : x.de));
    const opts = shuffle([answer, ...pool]);
    S.cur.opts = opts;
    $('#exercise').innerHTML = `<p class="ex-title">${item.retry ? 'Noch mal: ' : ''}Was bedeutet das?</p>${prompt('think')}
      <div class="options">${opts.map((o, i) => `<button class="option" data-i="${i}"><kbd>${i + 1}</kbd>${esc(o)}</button>`).join('')}</div>`;
    footCheck(true);
  } else if (type === 'type') {
    $('#exercise').innerHTML = `<p class="ex-title">Schreib es auf Englisch</p>${prompt('write')}
      <textarea class="field type-in" id="type-in" placeholder="Auf Englisch …" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false"></textarea>`;
    footCheck(true);
    const ta = $('#type-in');
    ta.addEventListener('input', () => ($('#btn-check').disabled = !ta.value.trim()));
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (ta.value.trim()) check(); } });
    setTimeout(() => ta.focus(), 100);
  } else {
    $('#exercise').innerHTML = `<p class="ex-title">Weißt du es?</p>${prompt('cards')}<div id="flip-slot"></div>`;
    foot.innerHTML = `<button class="btn primary big full" id="btn-reveal">Lösung zeigen</button>`;
    $('#btn-reveal').onclick = () => {
      $('#flip-slot').innerHTML = `<div class="flip-answer">${esc(answer)}</div>`;
      foot.innerHTML = `<div class="foot-row"><button class="btn red big" id="f-no">Wusste ich nicht</button><button class="btn green big" id="f-yes">Wusste ich</button></div>`;
      $('#f-no').onclick = () => grade(false, true);
      $('#f-yes').onclick = () => grade(true, true);
    };
  }
  if (askLang === 'en' && !item.retry) speak(ask, 'en');
}

function footCheck(disabled) {
  $('#learn-foot').innerHTML = `<button class="btn primary big full" id="btn-check" ${disabled ? 'disabled' : ''}>Prüfen</button>`;
  $('#btn-check').onclick = check;
}

$('#exercise').addEventListener('click', (e) => {
  const say = e.target.closest('[data-say]');
  if (say) return speak(say.dataset.say, 'en');
  const opt = e.target.closest('.option');
  if (opt && !S.cur.locked) {
    $('#exercise').querySelectorAll('.option').forEach((o) => o.classList.toggle('sel', o === opt));
    S.cur.sel = Number(opt.dataset.i);
    $('#btn-check').disabled = false;
  }
});
document.addEventListener('keydown', (e) => {
  if (!S || !S.cur || S.cur.type !== 'choice' || S.cur.locked) return;
  const n = Number(e.key);
  if (n >= 1 && n <= 4) $('#exercise').querySelectorAll('.option')[n - 1]?.click();
  if (e.key === 'Enter' && S.cur.sel != null) check();
});

function norm(s) {
  return s.toLowerCase().trim()
    .replace(/^(to|the|a|an|der|die|das|ein|eine|sich)\s+/, '')
    .replace(/[.!?,;:"'’()]/g, '').replace(/\s+/g, ' ');
}
function lev(a, b) {
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return m[a.length][b.length];
}
function compare(input, target) {
  const opts = target.split(/[,;/]/).map(norm).filter(Boolean);
  const i = norm(input);
  if (!i) return 'wrong';
  if (opts.includes(i) || norm(target) === i) return 'right';
  if (opts.some((o) => o.length > 4 && lev(o, i) <= 1)) return 'typo';
  return 'wrong';
}

function check() {
  const c = S.cur; if (c.locked) return;
  c.locked = true;
  let ok;
  if (c.type === 'choice') {
    ok = c.opts[c.sel] === c.answer;
    $('#exercise').querySelectorAll('.option').forEach((o, i) => {
      if (c.opts[i] === c.answer) o.classList.add('right');
      else if (i === c.sel) o.classList.add('wrong');
    });
  } else {
    const r = compare($('#type-in').value, c.answer);
    ok = r !== 'wrong';
    c.typo = r === 'typo';
    $('#type-in').disabled = true;
  }
  grade(ok, false);
}

const PRAISE = ['Super!', 'Klasse!', 'Genau!', 'Stark!', 'Perfekt!', 'Weiter so!'];
function grade(ok, isFlip) {
  const { item } = S.cur;
  const w = item.w;
  // Nur der erste Versuch zählt für den Wiederholungsplan
  if (S.practice) {
    if (!S.graded.has(w.id)) { S.graded.add(w.id); if (ok) { S.firstTry++; S.xp += 5; } }
  } else if (!S.graded.has(w.id)) {
    S.graded.add(w.id);
    w.reviews++;
    if (ok) {
      w.correct++;
      w.stage = Math.min(w.stage + 1, MAX_STAGE);
      w.due = startOfDay() + INTERVALS[w.stage] * DAY;
      S.firstTry++; S.xp += 10;
    } else {
      w.stage = 1;
      w.due = startOfDay() + DAY;
    }
    save();
  }
  S.queue.shift();
  if (ok) S.done++;
  else S.queue.push({ w, retry: true }); // falsch → kommt am Ende der Einheit nochmal

  if (isFlip) return nextCard();

  const foot = $('#learn-foot');
  foot.className = `learn-foot ${ok ? 'ok' : 'bad'}`;
  const sol = ok && !S.cur.typo ? '' : `<div class="sol">${S.cur.typo ? 'Kleiner Tippfehler. Richtig ist: ' : 'Richtig: '}${esc(S.cur.answer)}</div>`;
  foot.innerHTML = `<div class="feedback"><div class="badge">${ic(ok ? 'check' : 'close')}</div>
    <div><b>${ok ? PRAISE[Math.floor(Math.random() * PRAISE.length)] : 'Nicht ganz …'}</b>${sol}</div></div>
    <button class="btn ${ok ? 'green' : 'red'} big full" id="btn-next">Weiter</button>`;
  const prompt = $('#exercise .ex-prompt');
  if (prompt) prompt.querySelector('.dodo').outerHTML = dodoImg(!ok ? 'sad' : S.cur.typo ? 'shy' : dodoPick('thumbs', 'laugh', 'excited'), 'pop');
  $('#btn-next').onclick = nextCard;
  $('#btn-next').focus();
  if (!ok || S.cur.toEn) speak(S.cur.toEn ? S.cur.answer : w.en, 'en');
}

function finish() {
  const today = dayKey();
  if (state.lastDay !== today) {
    state.streak = state.lastDay === dayKey(Date.now() - DAY) ? state.streak + 1 : 1;
    state.lastDay = today;
  }
  state.xp += S.xp;
  save();
  const acc = Math.round((S.firstTry / S.total) * 100);
  const pose = acc === 100 ? 'trophy' : state.streak >= 3 ? 'fire' : 'dance';
  $('#exercise').innerHTML = `<div class="done">${dodoImg(pose, 'pop')}<h1>${acc === 100 ? 'Alles richtig!' : S.practice ? 'Übung geschafft!' : 'Einheit geschafft!'}</h1>
    <div class="done-stats">
      <div class="done-stat" style="border-color:var(--yellow)"><span style="background:var(--yellow)">XP</span><b>+${S.xp}</b></div>
      <div class="done-stat" style="border-color:var(--green)"><span style="background:var(--green)">Treffer</span><b>${acc}%</b></div>
      <div class="done-stat" style="border-color:#FF7A2F"><span style="background:#FF7A2F">Serie</span><b>${ic('flame')} ${state.streak}</b></div>
    </div></div>`;
  $('#learn-foot').className = 'learn-foot';
  $('#learn-foot').innerHTML = `<div class="foot-row">
    <button class="btn ghost big" id="btn-again">${ic('repeat')}<span>Nochmal</span></button>
    <button class="btn primary big" id="btn-finish">Fertig</button></div>`;
  $('#btn-finish').onclick = endLearn;
  // Dieselben Wörter gleich noch einmal, als Übung
  const same = S.words.filter((w) => state.words.includes(w));
  $('#btn-again').onclick = () => startSession(true, same);
  confetti();
}
function confetti() {
  const colors = ['#7C5CFF', '#FFC94A', '#3CC46B', '#FF7A7A', '#4FC3F7'];
  for (let i = 0; i < 60; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % colors.length];
    c.style.animationDuration = 1.6 + Math.random() * 1.6 + 's';
    c.style.animationDelay = Math.random() * 0.5 + 's';
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 4000);
  }
}

// ---------- Erinnerung ----------
$('#reminder-time').addEventListener('change', (e) => { state.reminder = e.target.value; save(); renderReminder(); });

// In der iPhone-App: echte Mitteilungen. Für jeden der nächsten 30 Tage plant iOS eine Erinnerung
// zur gewählten Uhrzeit, mit der Zahl der dann fälligen Wörter. Tage ohne fällige Wörter bleiben still.
function scheduleNative() {
  clearTimeout(scheduleNative.t);
  scheduleNative.t = setTimeout(() => {
    const [h, m] = (state.reminder || '19:00').split(':').map(Number);
    const items = [];
    for (let d = 0; d < 30; d++) {
      const at = new Date(startOfDay() + d * DAY + DAY / 2);
      at.setHours(h, m, 0, 0);
      const t = at.getTime();
      items.push({ at: t, count: state.words.filter((w) => w.due <= t).length });
    }
    NATIVE.postMessage({ type: 'schedule', items, badge: dueWords().length });
  }, 300);
}
window.dodoNativePermission = (granted, fromRequest) => {
  const b = $('#btn-ics');
  b.innerHTML = `${ic(granted ? 'check' : 'bell')}<span>${granted ? 'Erinnerungen aktiv' : 'Erinnerungen aktivieren'}</span>`;
  b.classList.toggle('secondary', !granted);
  b.classList.toggle('ghost', granted);
  if (granted) { scheduleNative(); if (fromRequest) toast('Dodo meldet sich, wenn Wörter fällig sind'); }
  else if (fromRequest) toast('Bitte erlaube Mitteilungen unter Einstellungen → Dodo');
};
if (NATIVE) {
  $('#reminder-text').textContent = 'Dodo schickt dir zur gewählten Uhrzeit eine Mitteilung, sobald Wörter fällig sind. Die Zahl am App-Icon zeigt, wie viele es gerade sind.';
  $('#btn-ics').innerHTML = `${ic('bell')}<span>Erinnerungen aktivieren</span>`;
  NATIVE.postMessage({ type: 'checkPermission' });
}

// ---------- Push (Web-App auf dem Home-Bildschirm, wie bei Tagwerk) ----------
// Der Server schickt zur gewählten Stunde ein leeres Signal, aber nur an Tagen, an denen Wörter
// fällig sind. Wie viele es sind, liest der Service Worker aus dem Cache, den die App hier füllt.
const PUSH_API = 'api/push';
const PUSH_OK = !NATIVE && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const STANDALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Fällige Wörter zur Erinnerungszeit an den nächsten 30 Tagen
function dueByDay() {
  const [h, m] = (state.reminder || '19:00').split(':').map(Number);
  const days = {};
  for (let d = 0; d < 30; d++) {
    const at = new Date(startOfDay() + d * DAY + DAY / 2);
    at.setHours(h, m, 0, 0);
    const n = state.words.filter((w) => w.due <= at.getTime()).length;
    if (n) days[isoDay(at)] = n;
  }
  return days;
}
async function postPush(body) {
  const res = await fetch(PUSH_API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Der Server ist gerade nicht erreichbar.');
  return data;
}
async function pushSubscription(create) {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub && create) {
    const res = await fetch(PUSH_API);
    if (!res.ok) throw new Error('Mitteilungen sind auf dem Server noch nicht eingerichtet.');
    const raw = atob((await res.json()).publicKey.replace(/-/g, '+').replace(/_/g, '/'));
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)) });
  }
  return sub;
}
// Cache für den Service Worker füllen und dem Server Stunde + fällige Tage melden (nur bei Änderung)
async function pushSync(force) {
  const days = dueByDay();
  try {
    const cache = await caches.open('dodo-push');
    await cache.put('/__due', new Response(JSON.stringify({ days }), { headers: { 'content-type': 'application/json' } }));
  } catch { /* Speicher blockiert */ }
  const payload = { hour: Number((state.reminder || '19:00').split(':')[0]), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, days: Object.keys(days) };
  const sig = JSON.stringify(payload);
  if (!force && localStorage.getItem('dodo-push-sig') === sig) return;
  const sub = await pushSubscription(Notification.permission === 'granted');
  if (!sub) return;
  await postPush({ op: 'subscribe', endpoint: sub.endpoint, ...payload });
  localStorage.setItem('dodo-push-sig', sig);
}
function syncPush() {
  clearTimeout(syncPush.t);
  syncPush.t = setTimeout(() => pushSync().catch(() => {}), 2000);
}

function renderReminder() {
  if (NATIVE) return;
  const btn = $('#btn-ics'), text = $('#reminder-text'), test = $('#btn-push-test');
  const hour = Number((state.reminder || '19:00').split(':')[0]);
  test.hidden = !state.push;
  if (PUSH_OK && (STANDALONE || !IS_IOS)) {
    text.textContent = `Dodo schickt dir gegen ${hour} Uhr eine Mitteilung, wenn Wörter fällig sind. An Tagen ohne fällige Wörter bleibt er still.`;
    btn.innerHTML = state.push ? `${ic('check')}<span>Mitteilungen aktiv</span>` : `${ic('bell')}<span>Mitteilungen aktivieren</span>`;
    btn.classList.toggle('secondary', !state.push);
    btn.classList.toggle('ghost', !!state.push);
  } else if (IS_IOS && !STANDALONE) {
    text.innerHTML = 'Damit Dodo dir Mitteilungen schicken kann, füge ihn zum Home-Bildschirm hinzu: In Safari auf <b>Teilen</b> tippen, dann <b>„Zum Home-Bildschirm“</b>. Öffne Dodo danach über das neue Icon.';
  }
}
async function togglePush() {
  if (state.push) {
    state.push = false; save(); renderReminder();
    localStorage.removeItem('dodo-push-sig');
    try {
      const sub = await pushSubscription(false);
      if (sub) { await postPush({ op: 'unsubscribe', endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
    } catch { /* egal */ }
    toast('Mitteilungen ausgeschaltet');
    return;
  }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast('Erlaube Mitteilungen in den iPhone-Einstellungen unter Dodo'); return; }
  try {
    await pushSubscription(true);
    state.push = true; save();
    await pushSync(true);
    renderReminder();
    toast('Dodo meldet sich, wenn Wörter fällig sind');
  } catch (e) {
    state.push = false; save(); renderReminder();
    toast(e.message || 'Das hat nicht geklappt');
  }
}
$('#btn-push-test').addEventListener('click', async () => {
  try {
    await pushSync(true);
    const sub = await pushSubscription(false);
    if (!sub) throw new Error('Dieses Gerät ist nicht angemeldet.');
    await postPush({ op: 'test', endpoint: sub.endpoint });
    toast('Test gesendet. Die Mitteilung kommt gleich.');
  } catch (e) { toast(e.message); }
});

$('#btn-ics').addEventListener('click', () => {
  if (NATIVE) { NATIVE.postMessage({ type: 'requestPermission' }); return; }
  if (PUSH_OK && (STANDALONE || !IS_IOS)) { togglePush(); return; }
  const [h, m] = (state.reminder || '19:00').split(':');
  const d = new Date(); const pad = (n) => String(n).padStart(2, '0');
  const start = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(h)}${pad(m)}00`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const url = location.href.split('#')[0];
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dodo Vokabeln//DE', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', `UID:dodo-vokabeln-reminder-${Date.now()}`, `DTSTAMP:${stamp}`,
    `DTSTART:${start}`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY',
    'SUMMARY:Vokabeln mit Dodo wiederholen',
    `DESCRIPTION:Deine fälligen Wörter warten! ${url}`, `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Dodo wartet auf dich!', 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  download(ics, 'text/calendar', 'dodo-erinnerung.ics');
  toast('Öffne die Datei und tippe auf „Hinzufügen“');
});

// ---------- Sicherung ----------
function download(text, type, name) {
  if (NATIVE) { NATIVE.postMessage({ type: 'share', name, text }); return; } // iOS-Teilen-Menü
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
$('#btn-export').addEventListener('click', () => {
  download(JSON.stringify(state, null, 2), 'application/json', `dodo-vokabeln-${dayKey()}.json`);
});
$('#file-import').addEventListener('change', async (e) => {
  const file = e.target.files[0]; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.words)) throw new Error();
    const known = new Set(state.words.map((w) => w.en.toLowerCase()));
    const fresh = data.words.filter((w) => w.en && w.de && !known.has(w.en.toLowerCase()));
    state.words.push(...fresh);
    save(); renderHome();
    toast(`${fresh.length} Wörter importiert`);
  } catch { toast('Diese Datei konnte ich nicht lesen'); }
  e.target.value = '';
});

// ---------- Hilfen ----------
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
document.addEventListener('visibilitychange', () => { if (!document.hidden && !S) renderHome(); });

// ---------- Hell / Dunkel ----------
function applyTheme(dark, save) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = dark ? '#14161F' : '#FFF8EE';
  $('#theme-toggle').setAttribute('aria-label', dark ? 'Helles Design einschalten' : 'Dunkles Design einschalten');
  if (save) localStorage.setItem('dodo-theme', dark ? 'dark' : 'light');
}
applyTheme(document.documentElement.dataset.theme === 'dark', false);
$('#theme-toggle').addEventListener('click', () => {
  const btn = $('#theme-toggle');
  btn.classList.remove('spin'); void btn.offsetWidth; btn.classList.add('spin');
  applyTheme(document.documentElement.dataset.theme !== 'dark', true);
});
// Ohne eigene Wahl folgt Dodo dem iPhone
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => { if (!localStorage.getItem('dodo-theme')) applyTheme(e.matches, false); });

renderDir();
renderReminder();
if (state.push && PUSH_OK) pushSync().catch(() => {}); // Stunde, Zeitzone, Tage frisch halten
// Aus einer Mitteilung geöffnet: direkt lernen
if (new URLSearchParams(location.search).has('learn')) {
  history.replaceState(null, '', location.pathname);
  if (dueWords().length) setTimeout(startSession, 300);
}
$('#add-dodo').innerHTML = dodoImg('listen');
$('#plan-dodo').innerHTML = dodoImg('check');
renderHome();
save();
