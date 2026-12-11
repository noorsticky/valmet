#!/usr/bin/env node
/* Bygger voiceover/rostverktyg.html: ett fristående verktyg som öppnas i webbläsaren på den egna
   datorn och skapar alla voice over-filer med ElevenLabs, utan att molnmiljön behöver nå ElevenLabs.
   Nyckeln skrivs in i verktyget och stannar i webbläsaren. Resultatet är en zip med en mp3 per rad,
   namngivna som i voiceover/manus.csv – packa upp i assets/vo/ och kör node tools/vo-manus.js.

   Verktyget sparar röstval och färdiga ljudfiler i webbläsaren (IndexedDB), så att inget försvinner
   om sidan laddas om. Byter man röst på en person görs bara den personens rader om.

   node tools/vo-studio.js   (kör vo-manus.js först så att manuset är aktuellt) */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
execFileSync('node', [path.join(__dirname, 'vo-manus.js')], { stdio: 'inherit' });
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'voiceover/voices.json'), 'utf8'));
const csv = fs.readFileSync(path.join(ROOT, 'voiceover/manus.csv'), 'utf8').replace(/^﻿/, '').trim().split('\n');
const head = csv.shift().split(';');
const parse = (line) => (line.match(/("([^"]|"")*"|[^;]*)(;|$)/g) || []).slice(0, head.length).map((c) => c.replace(/;$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'));
// raderna utan talare är tankarna vid väckarklockan kl 06:00. Då har man inte valt person än
// (det sker i spegeln 06:20), så de läses med berättarrösten
const ALARM = 'Berättare';
const rows = csv.map((l) => Object.fromEntries(parse(l).map((v, i) => [head[i], v])))
  .map((r) => ({ file: r.Fil, day: r.Dag, time: r.Tid, scene: r.Scen, who: r.Vem ? r.Vem.split(',')[0].trim() : ALARM, whoFull: r.Vem, kind: r.Typ, text: r.Text }));

// kön styr bara förslaget på röster; okänt = vilken röst som helst
const GENDER = {
  Ola: 'male', Tomas: 'male', Mikael: 'male', Jens: 'male', Samir: 'male', Patrik: 'male', Ali: 'male', Erik: 'male', Lyftare: 'male',
  Ulrika: 'female', Emma: 'female', Jonna: 'female', Linn: 'female', Lisa: 'female', Karin: 'female', 'Sara (HR)': 'female',
};
const data = JSON.stringify({ rows, cfg, GENDER, ALARM }).replace(/</g, '\\u003c');

const html = `<!doctype html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Vår dag – röstverktyg</title>
<style>
  :root { --bg: #f6f4ef; --card: #fff; --ink: #1d1c19; --mute: #6b675f; --line: #e4e0d8; --accent: #2f6f4f; --soft: #e8f1ec; --bad: #b3261e; --badsoft: #fbebeb; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 1000px; margin: 0 auto; padding: 32px 16px 80px; }
  h1 { margin: 0 0 4px; font-size: 26px; } h2 { margin: 0 0 6px; font-size: 18px; } h3 { margin: 18px 0 6px; font-size: 15px; }
  p { margin: 0 0 12px; color: var(--mute); }
  section { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 20px; margin: 18px 0; }
  section.done h2::after { content: ' ✓'; color: var(--accent); }
  label { font-weight: 600; display: block; margin-bottom: 6px; }
  input[type=password], select { width: 100%; padding: 8px 10px; border: 1px solid var(--line); border-radius: 8px; font: inherit; background: #fff; }
  button { padding: 8px 14px; border-radius: 8px; border: 1px solid var(--accent); background: var(--accent); color: #fff; font: inherit; font-weight: 600; cursor: pointer; white-space: nowrap; }
  button.ghost { background: #fff; color: var(--accent); }
  button.small { padding: 4px 10px; font-size: 13px; font-weight: 500; }
  button:disabled { opacity: .45; cursor: default; }
  .row { display: flex; gap: 10px; align-items: end; flex-wrap: wrap; }
  .row > div { flex: 1 1 260px; }
  table { width: 100%; border-collapse: collapse; }
  td, th { text-align: left; padding: 7px 6px; border-bottom: 1px solid var(--line); vertical-align: middle; }
  th { font-size: 13px; color: var(--mute); font-weight: 600; }
  td.n { color: var(--mute); font-size: 13px; white-space: nowrap; }
  .chip { display: inline-block; font-size: 12px; padding: 1px 8px; border-radius: 99px; background: var(--soft); color: var(--accent); margin: 1px 3px 1px 0; }
  .bar { height: 10px; background: var(--line); border-radius: 99px; overflow: hidden; margin: 12px 0 6px; }
  .bar i { display: block; height: 100%; width: 0; background: var(--accent); transition: width .2s; }
  .err { color: var(--bad); } .ok { color: var(--accent); }
  tr.dup td { background: var(--badsoft); } .warn { color: var(--bad); font-size: 12.5px; display: block; margin-top: 3px; }
  .steps { margin: 0; padding-left: 20px; color: var(--mute); } .steps li { margin: 4px 0; }
  .lines td.t { width: 100%; } .lines .who { font-weight: 600; white-space: nowrap; }
  .lines .kind { color: var(--mute); font-size: 12px; display: block; }
  .state { font-size: 12.5px; white-space: nowrap; } .state.miss { color: var(--mute); }
  .acts { white-space: nowrap; text-align: right; }
  .tabs { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 8px; }
  .tabs button[aria-pressed=true] { background: var(--accent); color: #fff; }
  #credits { font-size: 14px; }
  #log { font: 12.5px/1.45 ui-monospace, monospace; max-height: 160px; overflow: auto; background: #faf9f6; border: 1px solid var(--line); border-radius: 8px; padding: 10px; white-space: pre-wrap; margin-top: 10px; }
  #log:empty { display: none; }
</style>
</head>
<body>
<main>
  <h1>Vår dag – röstverktyg</h1>
  <p>Skapar voice over till alla ${rows.length} repliker, tankar och berättarrader med ElevenLabs. Allt körs här i webbläsaren och nyckeln skickas bara till ElevenLabs.</p>
  <p><b>Allt sparas i webbläsaren medan du jobbar:</b> röstval och färdiga ljudfiler finns kvar om du laddar om sidan eller stänger den och fortsätter en annan dag. Använd samma webbläsare och samma fil.</p>
  <ol class="steps"><li>Klistra in nyckeln. Rösterna hämtas direkt.</li><li>Klicka på <b>Föreslå röster</b>, eller välj själv, och provlyssna.</li><li>Skapa ljudfilerna, lyssna igenom och gör om det som låter fel.</li><li>Ladda ner zip-filen och skicka den till Claude.</li></ol>

  <section id="s1">
    <h2>1. Nyckel</h2>
    <div class="row">
      <div><label for="key">ElevenLabs API-nyckel</label><input id="key" type="password" autocomplete="off" placeholder="Klistra in nyckeln här"></div>
      <button id="load" class="ghost">Hämta röster igen</button>
    </div>
    <label style="font-weight:400;margin-top:10px"><input type="checkbox" id="remember"> Kom ihåg nyckeln på den här datorn</label>
    <p id="keymsg" style="margin:10px 0 0"></p>
    <p style="margin:6px 0 0;font-size:13.5px">Har du lagt till röster i ElevenLabs? Klicka på <b>Hämta röster igen</b>. Dina val ligger kvar.</p>
  </section>

  <section id="s2">
    <h2>2. Röster</h2>
    <p>En rad per person. Personen får samma röst i alla dagar den är med i, och tankarna läses med personens egen röst – lite lugnare än när personen pratar. Röd rad betyder att två personer med samma röst hörs i samma scen – det bör ändras.</p>
    <div class="row" style="margin-bottom:10px">
      <button id="suggest" disabled>Föreslå röster</button>
      <button class="ghost" id="saveSel">Spara röstval till fil</button>
      <button class="ghost" id="loadSel">Läs in röstval från fil</button>
      <input type="file" id="selFile" accept=".json,application/json" hidden>
    </div>
    <p id="need" style="font-size:13.5px"></p>
    <table><thead><tr><th>Person</th><th>Dagar</th><th>Rader</th><th style="width:40%">Röst</th><th></th></tr></thead><tbody id="people"></tbody></table>
  </section>

  <section id="s3">
    <h2>3. Skapa</h2>
    <p id="credits"></p>
    <div class="row">
      <div><label for="only">Vilka rader</label>
        <select id="only"><option value="">Alla dagar</option><option value="Ola">Olas dag</option><option value="Ulrika">Ulrikas dag</option><option value="Tomas">Tomas dag</option></select></div>
      <button id="run" disabled>Skapa ljudfiler</button>
      <button id="stop" class="ghost" disabled>Pausa</button>
    </div>
    <div class="bar"><i id="prog"></i></div>
    <p id="status">Hämta rösterna först.</p>
    <div id="log"></div>
  </section>

  <section id="s4">
    <h2>4. Lyssna igenom</h2>
    <p>Alla rader i den ordning de kommer i kursen. ▶ spelar upp, <b>Gör om</b> skapar raden på nytt med samma röst. Pröva igen om en betoning blev konstig – det blir lite olika varje gång.</p>
    <div class="tabs" id="tabs"></div>
    <div id="lines"></div>
  </section>

  <section id="s5">
    <h2>5. Ladda ner</h2>
    <p id="dlmsg">Inga ljudfiler ännu.</p>
    <div class="row"><button id="dl" disabled>Ladda ner zip</button><button id="clear" class="ghost">Töm sparade ljudfiler</button></div>
  </section>
</main>
<script>
const { rows, cfg, GENDER, ALARM } = ${data};
const API = 'https://api.elevenlabs.io/v1';
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const FLOWS = ['Ola', 'Ulrika', 'Tomas'];
const flowTitle = { Ola: 'Olas dag', Ulrika: 'Ulrikas dag', Tomas: 'Tomas dag' };
// gemensamma rader (06:00, 06:20) hörs i alla dagar, utom personens egen tanke vid kalendern
const flowsOf = (r) => (r.day !== 'Gemensam' ? [r.day] : FLOWS.includes(r.who) ? [r.who] : FLOWS);
const count = {}, thoughts = {}; rows.forEach((r) => { count[r.who] = (count[r.who] || 0) + 1; if (r.kind === 'Tanke') thoughts[r.who] = (thoughts[r.who] || 0) + 1; });
const flowsOfWho = {}; rows.forEach((r) => { flowsOf(r).forEach((f) => { (flowsOfWho[r.who] = flowsOfWho[r.who] || new Set()).add(f); }); });
const speakers = Object.keys(count).sort((a, b) => (a === 'Berättare' ? -1 : b === 'Berättare' ? 1 : count[b] - count[a]));
const together = (a, b) => [...flowsOfWho[a]].some((f) => flowsOfWho[b].has(f));
// vilka scener en person hörs i (scenens id står först i filnamnet)
const scenesOf = {}; rows.forEach((r) => { (scenesOf[r.who] = scenesOf[r.who] || new Set()).add(r.file.split('_')[0]); });
const sameScene = (a, b) => [...scenesOf[a]].some((s) => scenesOf[b].has(s));

let voices = [], stopping = false, busy = false;
let saved = {}; try { saved = JSON.parse(localStorage.getItem('vardag_voices') || '{}'); } catch (e) {}
const persist = () => { try { localStorage.setItem('vardag_voices', JSON.stringify(saved)); } catch (e) {} };
const log = (t, cls) => { const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = t; $('#log').prepend(d); };
const key = () => $('#key').value.trim();
const voiceOf = (who) => saved[who] || '';
const voiceName = (id) => (voices.find((v) => v.voice_id === id) || {}).name || '';

/* ---------- färdiga ljudfiler, sparade i webbläsaren ---------- */
const files = new Map(); // fil → { blob, voice, text }
let db = null;
function openDb() {
  return new Promise((ok) => {
    try {
      const q = indexedDB.open('vardag-vo', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('files');
      q.onsuccess = () => { db = q.result; ok(); };
      q.onerror = () => ok();
    } catch (e) { ok(); }
  });
}
function dbAll() {
  return new Promise((ok) => {
    if (!db) return ok();
    const t = db.transaction('files').objectStore('files'), keys = t.getAllKeys(), vals = t.getAll();
    vals.onsuccess = () => { keys.result.forEach((k, i) => files.set(k, vals.result[i])); ok(); };
    vals.onerror = () => ok();
  });
}
const dbPut = (k, v) => { try { if (db) db.transaction('files', 'readwrite').objectStore('files').put(v, k); } catch (e) {} };
const dbClear = () => { try { if (db) db.transaction('files', 'readwrite').objectStore('files').clear(); } catch (e) {} };
// en fil räknas som klar bara om den gjordes med personens nuvarande röst
const ready = (r) => { const f = files.get(r.file); return !!f && f.voice === voiceOf(r.who) && f.text === r.text; };

async function tts(r) {
  const voice = voiceOf(r.who);
  if (!voice) throw new Error('ingen röst vald för ' + r.who);
  const res = await fetch(API + '/text-to-speech/' + voice + '?output_format=' + cfg.output_format, {
    method: 'POST',
    headers: { 'xi-api-key': key(), 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify({ text: r.text, model_id: cfg.model_id, voice_settings: r.kind === 'Tanke' ? cfg.thought_settings : cfg.settings }),
  });
  if (!res.ok) throw new Error(res.status + ' ' + (await res.text()).slice(0, 200));
  const blob = await res.blob();
  const entry = { blob, voice, text: r.text };
  files.set(r.file, entry); dbPut(r.file, entry);
  return blob;
}
let player = null;
function play(blob) { if (player) player.pause(); player = new Audio(URL.createObjectURL(blob)); player.play(); }

/* ---------- 1. nyckel och röster ---------- */
try { const k = localStorage.getItem('vardag_key'); if (k) { $('#key').value = k; $('#remember').checked = true; } } catch (e) {}
async function loadVoices() {
  if (!key()) { $('#keymsg').textContent = 'Klistra in nyckeln för att börja.'; return; }
  $('#keymsg').textContent = 'Hämtar röster…';
  try {
    const res = await fetch(API + '/voices', { headers: { 'xi-api-key': key() } });
    if (!res.ok) throw new Error(res.status === 401 ? 'nyckeln godtogs inte' : res.status + ' ' + (await res.text()).slice(0, 200));
    voices = (await res.json()).voices.sort((a, b) => a.name.localeCompare(b.name, 'sv'));
    $('#keymsg').innerHTML = '<span class="ok">Nyckeln fungerar. ' + voices.length + ' röster hittades.</span>';
    $('#s1').classList.add('done');
    try { if ($('#remember').checked) localStorage.setItem('vardag_key', key()); } catch (e) {}
    $('#suggest').disabled = false;
    renderPeople(); refresh(); loadCredits();
  } catch (e) {
    $('#keymsg').innerHTML = '<span class="err">Kunde inte hämta röster: ' + esc(e.message) + '</span>';
  }
}
let credits = null;
async function loadCredits() {
  try {
    const res = await fetch(API + '/user/subscription', { headers: { 'xi-api-key': key() } });
    if (!res.ok) return;
    const j = await res.json();
    credits = Math.max(0, (j.character_limit || 0) - (j.character_count || 0));
    refresh();
  } catch (e) {}
}
$('#load').onclick = loadVoices;
let keyTimer;
$('#key').addEventListener('input', () => { clearTimeout(keyTimer); keyTimer = setTimeout(loadVoices, 500); });
$('#remember').onchange = () => { try { if (!$('#remember').checked) localStorage.removeItem('vardag_key'); else if (key()) localStorage.setItem('vardag_key', key()); } catch (e) {} };

/* ---------- 2. röster per person ---------- */
const gender = (v) => ((v.labels || {}).gender || '').toLowerCase();
const label = (v) => v.name + (v.labels ? ' · ' + Object.values(v.labels).filter(Boolean).join(', ') : '');
function clashes(who) {
  const v = voiceOf(who);
  return v ? speakers.filter((o) => o !== who && voiceOf(o) === v && together(who, o)) : [];
}
const hardClash = (who) => clashes(who).filter((o) => sameScene(who, o));
function renderPeople() {
  const opts = '<option value="">– välj röst –</option>' + voices.map((v) => '<option value="' + v.voice_id + '">' + esc(label(v)) + '</option>').join('');
  $('#people').innerHTML = speakers.map((w) => '<tr data-who="' + esc(w) + '"><td><b>' + esc(w) + '</b></td><td>' +
    [...flowsOfWho[w]].map((f) => '<span class="chip">' + f + '</span>').join('') + '</td><td class="n">' + count[w] + (thoughts[w] ? '<br>varav ' + thoughts[w] + ' tankar' : '') +
    '</td><td><select>' + opts + '</select><span class="warn"></span></td><td><button class="ghost small" data-play>Provlyssna</button></td></tr>').join('');
  document.querySelectorAll('#people tr').forEach((tr) => {
    const w = tr.dataset.who, s = tr.querySelector('select'), b = tr.querySelector('[data-play]');
    s.value = voiceOf(w);
    s.onchange = () => { saved[w] = s.value; persist(); refresh(); };
    b.onclick = async () => {
      // provlyssningen är personens första rad – den sparas, så den behöver inte göras igen
      const r = rows.find((x) => x.who === w);
      if (ready(r)) { play(files.get(r.file).blob); return; }
      b.disabled = true; b.textContent = 'Skapar…';
      try { play(await tts(r)); refresh(); } catch (e) { log('Provlyssning misslyckades: ' + e.message, 'err'); }
      b.disabled = false; b.textContent = 'Provlyssna';
    };
  });
  const most = Math.max(...FLOWS.map((f) => speakers.filter((w) => flowsOfWho[w].has(f)).length));
  $('#need').innerHTML = 'Du har <b>' + voices.length + '</b> röster. Den dag med flest talare har <b>' + most + '</b>.' +
    (voices.length < most ? ' Det räcker inte till en egen röst för alla. Förslaget låter då personer som aldrig hörs i samma scen dela röst – helst de med få rader.' : '');
}
function markPeople() {
  let missing = 0;
  document.querySelectorAll('#people tr').forEach((tr) => {
    const w = tr.dataset.who, c = clashes(w), hard = hardClash(w);
    if (!voiceOf(w)) missing++;
    tr.classList.toggle('dup', hard.length > 0);
    const warn = tr.querySelector('.warn');
    warn.style.color = hard.length ? '' : 'var(--mute)';
    warn.textContent = hard.length ? 'Samma röst som ' + hard.slice(0, 3).join(', ') + (hard.length > 3 ? ' m.fl.' : '') + ' i samma scen'
      : c.length ? 'Delar röst med ' + c.slice(0, 3).join(', ') + (c.length > 3 ? ' m.fl.' : '') + ' – hörs aldrig i samma scen' : '';
    const s = tr.querySelector('select'); if (s.value !== voiceOf(w)) s.value = voiceOf(w);
  });
  $('#s2').classList.toggle('done', voices.length > 0 && !missing);
}
// fyll i tomma val: olika röster inom en dag, rätt kön där det går, flest rader först
$('#suggest').onclick = () => {
  const empty = speakers.filter((w) => !voiceOf(w) || !voices.some((v) => v.voice_id === voiceOf(w)));
  for (const w of empty) {
    const taken = new Set(speakers.filter((o) => o !== w && voiceOf(o) && together(w, o)).map(voiceOf));
    const want = GENDER[w];
    const fits = (v) => !want || !gender(v) || gender(v) === want;
    const used = (v) => speakers.filter((o) => voiceOf(o) === v.voice_id).length;
    let pick = voices.filter((v) => !taken.has(v.voice_id) && fits(v)).sort((a, b) => used(a) - used(b))[0]
      || voices.filter((v) => !taken.has(v.voice_id)).sort((a, b) => used(a) - used(b))[0];
    if (!pick) {
      // för få röster: dela röst med någon som aldrig hörs i samma scen, helst en med få rader
      const ok = (v) => !speakers.some((o) => o !== w && voiceOf(o) === v.voice_id && (sameScene(w, o) || o === 'Berättare'));
      const load = (v) => speakers.filter((o) => voiceOf(o) === v.voice_id && together(w, o)).reduce((n, o) => n + count[o], 0);
      pick = voices.filter((v) => ok(v) && fits(v)).sort((a, b) => load(a) - load(b))[0]
        || voices.filter(ok).sort((a, b) => load(a) - load(b))[0]
        || voices.slice().sort((a, b) => load(a) - load(b))[0];
    }
    if (pick) saved[w] = pick.voice_id;
  }
  persist(); refresh();
  log(empty.length ? 'Föreslog röster för ' + empty.length + ' personer. Ändra gärna.' : 'Alla har redan en röst.', 'ok');
};
$('#saveSel').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(saved, null, 2)], { type: 'application/json' }));
  a.download = 'vardag-rostval.json'; a.click();
};
$('#loadSel').onclick = () => $('#selFile').click();
$('#selFile').onchange = async () => {
  const f = $('#selFile').files[0]; if (!f) return;
  try { const j = JSON.parse(await f.text()); saved = { ...saved, ...(j.voices || j) }; persist(); refresh(); log('Röstval inlästa från ' + f.name, 'ok'); }
  catch (e) { log('Kunde inte läsa filen: ' + e.message, 'err'); }
  $('#selFile').value = '';
};

/* ---------- 3. skapa ---------- */
const selected = () => rows.filter((r) => !$('#only').value || flowsOf(r).includes($('#only').value));
function refresh() {
  if (voices.length) markPeople();
  const sel = selected(), todo = sel.filter((r) => !ready(r)), chars = todo.reduce((n, r) => n + r.text.length, 0);
  const done = rows.filter(ready).length;
  $('#prog').style.width = (100 * (sel.length - todo.length) / sel.length) + '%';
  if (!busy) {
    $('#status').innerHTML = !voices.length ? 'Hämta rösterna först.'
      : todo.length ? (sel.length - todo.length) + ' av ' + sel.length + ' klara. Kvar att skapa: ' + todo.length + ' rader, ' + chars.toLocaleString('sv') + ' tecken.'
        : '<span class="ok">Alla ' + sel.length + ' rader är klara.</span>';
    $('#run').disabled = !voices.length || !todo.length;
    $('#run').textContent = done ? 'Skapa resten' : 'Skapa ljudfiler';
  }
  $('#credits').innerHTML = credits == null ? '' : 'Kvar på ElevenLabs-kontot: <b>' + credits.toLocaleString('sv') + '</b> tecken.' +
    (credits < chars ? ' <span class="err">Det räcker inte till allt som är kvar (' + chars.toLocaleString('sv') + ').</span>' : '');
  $('#s3').classList.toggle('done', done === rows.length);
  $('#dl').disabled = !done;
  $('#dlmsg').innerHTML = done ? '<b>' + done + '</b> av ' + rows.length + ' ljudfiler klara.' + (done < rows.length ? ' Du kan ladda ner redan nu och skicka resten senare.' : ' Allt är klart!') : 'Inga ljudfiler ännu.';
  renderLines();
}
$('#only').onchange = refresh;
$('#run').onclick = async () => {
  const todo = selected().filter((r) => !ready(r));
  const missing = [...new Set(todo.filter((r) => !voiceOf(r.who)).map((r) => r.who))];
  if (missing.length) { $('#status').innerHTML = '<span class="err">Välj röst för: ' + esc(missing.join(', ')) + ' (eller klicka på Föreslå röster).</span>'; return; }
  busy = true; stopping = false; $('#run').disabled = true; $('#stop').disabled = false;
  let n = 0, fail = 0;
  for (const r of todo) {
    if (stopping) break;
    $('#status').textContent = 'Skapar ' + (n + 1) + ' av ' + todo.length + ': ' + r.who + ' – ' + r.text.slice(0, 60);
    let ok = false;
    for (let attempt = 0; attempt < 3 && !ok; attempt++) {
      try { await tts(r); ok = true; }
      catch (e) {
        if (attempt === 2 || /401|quota/i.test(e.message)) { fail++; log('✗ ' + r.who + ': ' + e.message, 'err'); if (/401|quota/i.test(e.message)) stopping = true; break; }
        await new Promise((s) => setTimeout(s, 1500 * (attempt + 1)));
      }
    }
    n++;
    if (n % 5 === 0 || n === todo.length) refresh();
  }
  busy = false; $('#stop').disabled = true;
  refresh(); loadCredits();
  if (fail) $('#status').innerHTML += ' <span class="err">' + fail + ' rader misslyckades – klicka igen för att försöka med dem.</span>';
  else if (stopping) $('#status').innerHTML += ' Pausat – klicka på Skapa resten för att fortsätta.';
};
$('#stop').onclick = () => { stopping = true; $('#stop').disabled = true; };

/* ---------- 4. lyssna igenom ---------- */
let tab = 'Ola';
$('#tabs').innerHTML = FLOWS.map((f) => '<button class="ghost small" data-tab="' + f + '">' + flowTitle[f] + '</button>').join('');
$('#tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; renderLines(); } };
function renderLines() {
  document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === tab));
  const list = rows.filter((r) => flowsOf(r).includes(tab));
  const scenes = []; list.forEach((r) => { const k = r.time + ' · ' + r.scene; if (!scenes.length || scenes[scenes.length - 1].k !== k) scenes.push({ k, rs: [] }); scenes[scenes.length - 1].rs.push(r); });
  $('#lines').innerHTML = scenes.map((s) => '<h3>' + esc(s.k) + '</h3><table class="lines"><tbody>' + s.rs.map((r) => {
    const ok = ready(r);
    return '<tr data-file="' + r.file + '"><td class="who">' + esc(r.who) + '<span class="kind">' + esc(r.kind) + '</span></td><td class="t">' + esc(r.text) +
      '</td><td class="state' + (ok ? '' : ' miss') + '">' + (ok ? '✓' : 'saknas') + '</td><td class="acts">' +
      (ok ? '<button class="ghost small" data-act="play">▶</button> ' : '') + '<button class="ghost small" data-act="redo"' + (voiceOf(r.who) && key() ? '' : ' disabled') + '>' + (ok ? 'Gör om' : 'Skapa') + '</button></td></tr>';
  }).join('') + '</tbody></table>').join('');
}
$('#lines').onclick = async (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const r = rows.find((x) => x.file === b.closest('tr').dataset.file);
  if (b.dataset.act === 'play') { play(files.get(r.file).blob); return; }
  b.disabled = true; b.textContent = '…';
  try { play(await tts(r)); } catch (err) { log('✗ ' + r.who + ': ' + err.message, 'err'); }
  refresh();
};

/* ---------- 5. zip ---------- */
// enkel zip utan komprimering (mp3 går ändå inte att packa mer)
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u) => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
async function makeZip(entries) {
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  for (const [name, data] of entries) {
    const u = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : enc.encode(data);
    const nm = enc.encode(name), crc = crc32(u);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, crc, true); h.setUint32(18, u.length, true); h.setUint32(22, u.length, true); h.setUint16(26, nm.length, true);
    parts.push(h, nm, u);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true); c.setUint32(20, u.length, true); c.setUint32(24, u.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    central.push(c, nm);
    off += 30 + nm.length + u.length;
  }
  const size = central.reduce((n, x) => n + x.byteLength, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, entries.length, true); e.setUint16(10, entries.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, e], { type: 'application/zip' });
}
$('#dl').onclick = async () => {
  const done = rows.filter(ready);
  const v = { ...cfg, voices: Object.fromEntries(speakers.map((w) => [w, voiceOf(w)])), voice_names: Object.fromEntries(speakers.map((w) => [w, voiceName(voiceOf(w))])) };
  const blob = await makeZip([...done.map((r) => [r.file, files.get(r.file).blob]), ['voices.json', JSON.stringify(v, null, 2)]]);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'vardag-voiceover.zip'; a.click();
};
$('#clear').onclick = () => {
  if (!confirm('Ta bort alla sparade ljudfiler i webbläsaren? Röstvalen ligger kvar.')) return;
  files.clear(); dbClear(); refresh();
};

openDb().then(dbAll).then(() => { refresh(); if (key()) loadVoices(); });
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'voiceover/rostverktyg.html'), html);
console.log(`voiceover/rostverktyg.html: ${rows.length} rader, ${new Set(rows.map((r) => r.who)).size} talare.`);
