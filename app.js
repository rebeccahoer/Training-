/* Trainingstagebuch – alle Daten bleiben in der Datenbank (IndexedDB) dieses Browsers. */
'use strict';

/* ---------- 1. Grundeinstellungen ---------- */
// Trainingsplan: Übung, Sätze, Wiederholungen von–bis, Gewichtsschritt in kg
const U = (name, saetze, von, bis, schritt) => ({name, saetze, von, bis, schritt});
const PLAN = [
  {name: 'Tag 1: Beine und Po', cardio: 15, uebungen: [U('Beinpresse', 3, 8, 12, 10), U('Leg curl', 3, 8, 12, 5), U('Abductor', 3, 8, 12, 2.5), U('Latzug', 4, 8, 12, 5), U('Brust', 3, 8, 12, 2.5), U('Situps mit angehobenen Knien', 3, 20, 30, 1)]},
  {name: 'Tag 2: Oberkörper', cardio: 10, uebungen: [U('Rudern sitzend (Kabelzug)', 4, 8, 12, 2.5), U('Bankdrücken', 3, 8, 12, 2.5), U('Sitzend Hantel nach oben', 3, 8, 12, 1), U('Seitl. Schulter heben (Nussknacker)', 3, 8, 12, 1), U('Bizeps mit Hantel', 3, 8, 12, 1), U('Trizeps', 3, 8, 12, 2.5), U('Lunches', 2, 12, 20, 1)]},
  {name: 'Tag 3: Rücken, Po, Bauch', cardio: 15, uebungen: [U('Kniebeugen', 3, 8, 12, 1), U('Lendenwirbel heben', 3, 8, 12, 2), U('Latzug', 3, 8, 12, 5), U('Schulter heben', 3, 8, 12, 1), U('Abductor', 3, 8, 12, 2.5), U('Bauch seitl.', 2, 12, 20, 2), U('Beinheben', 2, 12, 20, 1)]}
];
const STANDARD = {
  sportarten: [
    {id: 'skitouring', name: 'Skitouring', farbe: 1, felder: ['distanz', 'hm', 'puls'], wert: 'hmh'},
    {id: 'wandern', name: 'Wandern', farbe: 6, felder: ['distanz', 'hm', 'puls'], wert: 'hmh'},
    {id: 'krafttraining', name: 'Krafttraining', farbe: 7, felder: ['kraft'], wert: ''},
    {id: 'laufen', name: 'Laufen', farbe: 2, felder: ['distanz', 'hm', 'puls'], wert: 'tempo'},
    {id: 'langlaufen', name: 'Langlaufen', farbe: 3, felder: ['distanz', 'hm', 'puls'], wert: 'tempo'},
    {id: 'radfahren', name: 'Radfahren', farbe: 4, felder: ['distanz', 'hm', 'puls'], wert: 'kmh'},
    {id: 'klettersteig', name: 'Klettersteig', farbe: 8, felder: ['hm', 'puls'], wert: 'hmh'}
  ],
  ziel: {min: 240, n: 3},      // Wochenziel: Minuten und Anzahl
  maxMin: 480,                 // Obergrenze, bis zu der die App steigert
  start: '2027-01-04',         // Montag der KW 1/2027
  steigern: true,
  wdhMin: 8, wdhMax: 12, kgSchritt: 2.5,
  theme: 'auto',
  plan: PLAN,
  letzteSicherung: null
};
const FARBEN = {1: ['#9cc9f5', '#9cc9f5'], 2: ['#ffbe98', '#ffbe98'], 3: ['#93dfd0', '#93dfd0'], 4: ['#fbe08a', '#fbe08a'],
  5: ['#ff8fbd', '#ff8fbd'], 6: ['#a9d99a', '#a9d99a'], 7: ['#c3aef2', '#c3aef2'], 8: ['#f59a9a', '#f59a9a']};
const FELDER = {distanz: 'Distanz (km)', hm: 'Höhenmeter (hm)', puls: 'Durchschnittspuls', kraft: 'Übungen mit Sätzen und Cardio-Geräte'};
const EINHEITEN = ['Stockwerke', 'm', 'km', 'kcal'];
const GERAETE = ['Stiegen steigen', 'Rudern', 'Radfahren', 'Laufband', 'Crosstrainer'];
const einheitFuer = n => /stieg|step|trepp|stair/i.test(n) ? 'Stockwerke' : /ruder/i.test(n) ? 'm' : 'km';
const WERTE = {'': 'Kein Leistungswert', hmh: 'Höhenmeter pro Stunde', tempo: 'Tempo (min/km)', kmh: 'Geschwindigkeit (km/h)'};
const BEFINDEN = ['', 'Sehr schlecht', 'Schlecht', 'Mittel', 'Gut', 'Sehr gut'];
const TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const MONATE = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/* ---------- 2. Kleine Helfer ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const klon = o => JSON.parse(JSON.stringify(o));
const neueId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
const zwei = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
const tag = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const plus = (s, n) => { const d = tag(s); d.setDate(d.getDate() + n); return iso(d); };
const heute = () => iso(new Date());
const wtag = s => (tag(s).getDay() + 6) % 7;
const montag = s => plus(s, -wtag(s));
const tageZw = (a, b) => Math.round((tag(b) - tag(a)) / 864e5);
const kw = s => { const do_ = plus(montag(s), 3); return {j: +do_.slice(0, 4), w: 1 + Math.floor(tageZw(do_.slice(0, 4) + '-01-01', do_) / 7)}; };
const datum = s => s.split('-').reverse().join('.');
const gueltig = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(tag(s)) === s && s >= '1950-01-01';
const zahl = (n, k = 0) => n.toLocaleString('de-AT', {minimumFractionDigits: 0, maximumFractionDigits: k, useGrouping: true}).replace(/[\s\u00a0\u202f]/g, '.');
const dauer = m => { m = Math.round(m); return `${Math.floor(m / 60)}:${zwei(m % 60)}`; };
const tempo = x => { const s = Math.round(x * 60); return `${Math.floor(s / 60)}:${zwei(s % 60)}`; };
// Liest "12,5", "12.5", "1.234,5"; bei ganzen Zahlen auch "1.200"
function lies(t, ganz) {
  t = String(t ?? '').replace(/\s/g, '');
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (ganz && /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(t)) return NaN;
  return ganz ? Math.round(+t) : +t;
}
const text = n => n == null ? '' : String(n).replace('.', ',');
const mittel = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const summe = (a, f) => a.reduce((x, y) => x + (f(y) || 0), 0);

/* ---------- 3. Datenbank ---------- */
let db, T = [], E = klon(STANDARD), W = {};   // Trainings, Einstellungen, Wochenziele
function oeffne() {
  return new Promise((ok, nein) => {
    const r = indexedDB.open('trainingstagebuch', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('trainings', {keyPath: 'id'}); r.result.createObjectStore('meta'); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => nein(r.error);
  });
}
// Erst wenn die Datenbank "fertig" meldet, gilt etwas als gespeichert.
function schreibe(fn) {
  return new Promise((ok, nein) => {
    const t = db.transaction(['trainings', 'meta'], 'readwrite');
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => nein(t.error || new Error('Speichern abgebrochen'));
    fn(t.objectStore('trainings'), t.objectStore('meta'));
  });
}
const hole = r => new Promise((ok, nein) => { r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); });
async function lade() {
  const t = db.transaction(['trainings', 'meta']), m = t.objectStore('meta');
  const [a, e, w] = await Promise.all([hole(t.objectStore('trainings').getAll()), hole(m.get('einstellungen')), hole(m.get('wochenziele'))]);
  T = sortiere(a); E = {...klon(STANDARD), ...e}; W = w || {};
}
const sortiere = a => a.sort((x, y) => y.datum.localeCompare(x.datum) || (y.erstellt || 0) - (x.erstellt || 0));
const speichereMeta = () => schreibe((_, m) => { m.put(E, 'einstellungen'); m.put(W, 'wochenziele'); });

/* ---------- 4. Auswertung und Steigerung ---------- */
const sport = id => E.sportarten.find(s => s.id === id) || {id, name: 'Unbekannt', farbe: 0, felder: [], wert: ''};
const zwischen = (a, b, id) => T.filter(t => t.datum >= a && t.datum <= b && (!id || t.sport === id));
const summen = a => ({min: summe(a, t => t.dauer), km: summe(a, t => t.distanz), hm: summe(a, t => t.hm), n: a.length});

// Letztes normales Ziel (ohne Erholungswochen) bis zu dieser Woche
function basis(mo) {
  const k = Object.keys(W).filter(x => x <= mo && !W[x].erholung).sort().pop();
  return k ? W[k] : E.ziel;
}
const zielFuer = mo => W[mo] || basis(mo);
const runden5 = m => Math.round(m / 5) * 5;

// Vorschlag für das Ziel der Woche. null = kein Vorschlag nötig
function zielVorschlag(mo) {
  if (!E.steigern || mo <= E.start || W[mo]) return null;
  const nr = tageZw(E.start, mo) / 7, b = basis(mo);
  if (nr % 4 === 3) return {min: runden5(b.min * .65), n: Math.max(1, b.n - 1), erholung: true,
    titel: 'Erholungswoche', grund: 'Nach drei Trainingswochen folgt eine leichtere. In der Erholung wirst du stärker.'};
  let ref = plus(mo, -7);
  if ((nr - 1) % 4 === 3) ref = plus(mo, -14);      // Erholungswoche nicht als Maßstab nehmen
  const a = zwischen(ref, plus(ref, 6)), s = summen(a), z = zielFuer(ref), w = 'KW ' + kw(ref).w;
  const anst = a.filter(t => t.anstrengung).map(t => t.anstrengung), bef = a.filter(t => t.befinden).map(t => t.befinden);
  const quote = z.min ? s.min / z.min : 1;
  if (!a.length) return {min: b.min, n: b.n, titel: 'Ziel beibehalten', grund: `In ${w} ist kein Training eingetragen. Steig ruhig wieder ein, ohne etwas aufzuholen.`};
  if (quote < .7) return {min: Math.max(30, runden5(b.min * .9)), n: b.n, titel: 'Etwas zurücknehmen', grund: `In ${w} waren es ${dauer(s.min)} h von ${dauer(z.min)} h. Ein erreichbares Ziel bringt dich weiter.`};
  if (anst.length > 1 && mittel(anst) >= 8) return {min: b.min, n: b.n, titel: 'Ziel beibehalten', grund: `${w} war sehr anstrengend (im Schnitt ${zahl(mittel(anst), 1)} von 10).`};
  if (bef.length > 1 && mittel(bef) <= 2) return {min: b.min, n: b.n, titel: 'Ziel beibehalten', grund: `Dein Befinden war in ${w} eher schlecht.`};
  if (quote < 1 || s.n < z.n) return {min: b.min, n: b.n, titel: 'Ziel beibehalten', grund: `Das Ziel von ${w} war knapp. Schaffst du es diese Woche, steigert die App.`};
  if (b.min >= E.maxMin) return {min: b.min, n: b.n, titel: 'Umfang halten', grund: 'Deine Obergrenze ist erreicht. Verbessere dich jetzt über Tempo und Höhenmeter statt über mehr Stunden.'};
  return {min: Math.min(E.maxMin, Math.max(b.min + 5, runden5(b.min * 1.05))), n: b.n, titel: 'Leicht steigern', grund: `Ziel von ${w} erreicht. Rund 5 % mehr sind der nächste Schritt.`};
}

const gleich = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
function letzteUebung(name, bis, ohne) {
  for (const t of T) if (t.datum <= bis && t.id !== ohne) {
    const u = (t.uebungen || []).find(u => gleich(u.name, name));
    if (u && u.saetze.length) return {t, u};
  }
  return null;
}
const planUebung = name => { for (const d of E.plan) { const u = d.uebungen.find(u => gleich(u.name, name)); if (u) return u; } return null; };
const kraftSport = () => E.sportarten.find(s => s.felder.includes('kraft') && !s.aus);
// Nächster Plantag: der erste, der diese Woche noch fehlt
function naechsterTag() {
  const mo = montag(heute()), da = new Set(zwischen(mo, plus(mo, 6)).map(t => t.planTag));
  const i = E.plan.findIndex((d, i) => d.uebungen.length && !da.has(i + 1));
  return i < 0 || !kraftSport() ? null : i;
}
// Füllt das Formular mit den Übungen eines Plantags. Erholungswoche: ein Satz weniger.
// Gewicht wie zuletzt: in der Erholungswoche, in der ersten Planwoche und nach mehr als 3 Wochen Pause
function ladePlan(i) {
  const d = E.plan[i], erholung = W[montag(F.datum)]?.erholung;
  F.planTag = i + 1;
  F.uebungen = d.uebungen.map(u => {
    const v = kraftVorschlag(u.name, F.datum, F.id), n = Math.max(1, u.saetze - (erholung ? 1 : 0));
    const halten = v && (erholung || F.datum < plus(E.start, 7) || tageZw(v.datum, F.datum) > 21);
    let s = v ? (halten ? v.letzte : v.neu).slice(-n) : [];
    while (v && s.length < n) s = [...s, s.at(-1)];
    return {name: u.name, plan: `${n} ${n === 1 ? 'Satz' : 'Sätze'} mit ${u.von}–${u.bis} Wiederholungen`, saetze: v ? zuText(s) : Array.from({length: n}, () => ({wdh: '', kg: ''}))};
  });
  F.cardio = d.cardio ? [{name: 'Stiegen steigen', min: String(d.cardio), menge: '', einheit: 'Stockwerke', plan: true}] : [];
}
// Kraft: zuerst mehr Wiederholungen, dann mehr Gewicht
function kraftVorschlag(name, bis, ohne) {
  if (!name.trim()) return null;
  const l = letzteUebung(name, bis, ohne);
  if (!l) return null;
  const s = klon(l.u.saetze), top = Math.max(...s.map(x => x.kg)), oben = s.filter(x => x.kg === top), min = Math.min(...oben.map(x => x.wdh));
  const pl = planUebung(name), von = pl?.von || E.wdhMin, bisW = pl?.bis || E.wdhMax, schritt = pl?.schritt || E.kgSchritt;
  let grund;
  if (l.t.anstrengung >= 9) grund = 'Letztes Mal war sehr anstrengend, daher gleich bleiben.';
  else if (top > 0 && min >= bisW) { oben.forEach(x => { x.kg = +(x.kg + schritt).toFixed(2); x.wdh = von; }); grund = `Alle schweren Sätze mit ${bisW} oder mehr geschafft: mehr Gewicht.`; }
  else if (top === 0 && min >= Math.max(20, pl?.bis || 0)) grund = 'Wähle eine schwierigere Variante oder nimm Zusatzgewicht.';
  else { s.forEach(x => { const max = x.kg ? bisW : Math.max(20, pl?.bis || 0); if (x.wdh < max) x.wdh++; }); grund = 'Eine Wiederholung mehr pro Satz.'; }
  return {letzte: l.u.saetze, datum: l.t.datum, neu: s, grund};
}
// Cardio-Gerät: zuerst mehr Menge in gleicher Zeit, ohne Menge etwas mehr Minuten
function cardioVorschlag(name, bis, ohne) {
  if (!name.trim()) return null;
  let l; for (const t of T) if (t.datum <= bis && t.id !== ohne) { const c = (t.cardio || []).find(c => gleich(c.name, name)); if (c) { l = {t, c}; break; } }
  if (!l) return null;
  const neu = {...l.c}, schritt = {Stockwerke: 1, m: 50, km: .1, kcal: 5}[neu.einheit];
  let grund;
  if (l.t.anstrengung >= 9) grund = 'Letztes Mal war sehr anstrengend, daher gleich bleiben.';
  else if (neu.menge) { neu.menge = +(Math.max(neu.menge + schritt, Math.round(neu.menge * 1.05 / schritt) * schritt)).toFixed(2); grund = neu.min ? 'Etwas mehr in der gleichen Zeit.' : 'Rund 5 % mehr.'; }
  else if (neu.min < 60) { neu.min = Math.min(60, neu.min + Math.max(1, Math.round(neu.min * .05))); grund = 'Etwas länger als letztes Mal.'; }
  else grund = 'Lang genug. Steigere jetzt lieber das Tempo oder den Widerstand.';
  return {letzte: l.c, datum: l.t.datum, neu, grund};
}
const cardioText = c => [c.menge ? `${zahl(c.menge, 2)} ${c.einheit}` : '', c.min ? `${zahl(c.min)} min` : ''].filter(Boolean).join(' in ');
const cardioZuText = c => ({name: c.name, min: text(c.min), menge: text(c.menge), einheit: c.einheit});
const satzText = s => s.map(x => x.kg ? `${x.wdh} × ${zahl(x.kg, 2)} kg` : `${x.wdh} ×`).join(', ');

function leistung(a, wert) {
  a = a.filter(t => t.dauer && (wert === 'hmh' ? t.hm : t.distanz));
  if (!wert || !a.length) return null;
  const s = summen(a);
  return {n: a.length, v: wert === 'hmh' ? s.hm / s.min * 60 : wert === 'tempo' ? s.min / s.km : s.km / s.min * 60};
}
const wertText = (v, w) => w === 'tempo' ? tempo(v) + ' min/km' : zahl(v, w === 'kmh' ? 1 : 0) + (w === 'kmh' ? ' km/h' : ' hm/h');
const REKORDE = [['dauer', 'Längste Dauer', v => dauer(v) + ' h'], ['distanz', 'Weiteste Distanz', v => zahl(v, 1) + ' km'], ['hm', 'Meiste Höhenmeter', v => zahl(v) + ' hm']];
function neueRekorde(t) {
  const alt = T.filter(x => x.id !== t.id && x.datum <= t.datum), r = [];
  if (!t.uebungen && !t.cardio) for (const [k, n, f] of REKORDE) {
    const m = Math.max(0, ...alt.filter(x => x.sport === t.sport).map(x => x[k] || 0));
    if (m && t[k] > m) r.push(`${n}: ${f(t[k])}`);
  }
  for (const u of t.uebungen || []) {
    const m = Math.max(0, ...alt.flatMap(x => x.uebungen || []).filter(x => gleich(x.name, u.name)).flatMap(x => x.saetze.map(s => s.kg)));
    const n = Math.max(...u.saetze.map(s => s.kg));
    if (m && n > m) r.push(`${u.name}: ${zahl(n, 2)} kg`);
  }
  for (const c of t.cardio || []) if (c.menge) {
    const m = Math.max(0, ...alt.flatMap(x => x.cardio || []).filter(x => gleich(x.name, c.name) && x.einheit === c.einheit).map(x => x.menge || 0));
    if (m && c.menge > m) r.push(`${c.name}: ${zahl(c.menge, 2)} ${c.einheit}`);
  }
  return r;
}

/* ---------- 5. Oberfläche: gemeinsame Teile ---------- */
const app = $('#app');
let S = {verlauf: 'liste', filter: '', menge: 50, monat: null, tag: null, art: 'woche', bezug: null, metrik: 'min', aSport: ''};
let F = null;           // aktuelles Formular
let installEvent = null;
const dunkel = () => E.theme === 'dark' || (E.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
const punkt = s => `<span class="punkt" style="background:${(FARBEN[s.farbe] || ['#77858f', '#8b99a3'])[+dunkel()]}"></span>`;
function eintrag(t) {
  const s = sport(t.sport), d = [];
  if (t.distanz) d.push(zahl(t.distanz, 1) + ' km');
  if (t.hm) d.push(zahl(t.hm) + ' hm');
  if (t.uebungen?.length) d.push(t.uebungen.map(u => esc(u.name)).join(', '));
  if (t.cardio?.length) d.push(t.cardio.map(c => `${esc(c.name)} ${esc(cardioText(c))}`).join(', '));
  if (t.anstrengung) d.push('Anstrengung ' + t.anstrengung);
  return `<li><a class="eintrag" href="#eintrag-${esc(t.id)}">${punkt(s)}<span class="mitte"><b>${esc(s.name)}</b><span class="klein">${TAGE[wtag(t.datum)]}, ${datum(t.datum)}${d.length ? ' · ' + d.join(' · ') : ''}</span></span><span class="dauer">${dauer(t.dauer)} h</span></a></li>`;
}
const sportWahl = (id, wert) => `<select id="${id}" aria-label="Sportart filtern"><option value="">Alle Sportarten</option>${E.sportarten.map(s => `<option value="${esc(s.id)}" ${s.id === wert ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`;
const umschalt = (a, akt, liste) => `<div class="umschalt">${liste.map(([k, n]) => `<button type="button" data-a="${a}" data-v="${k}" aria-pressed="${k === akt}">${n}</button>`).join('')}</div>`;
let toastUhr;
function toast(t, ms = 3200) { const e = $('#toast'); e.textContent = t; e.classList.add('da'); clearTimeout(toastUhr); toastUhr = setTimeout(() => e.classList.remove('da'), ms); }
// Eigener Dialog; liefert den Wert der gedrückten Schaltfläche, sonst ''
function dialog(html) {
  const d = $('#dlg');
  d.innerHTML = `<form method="dialog">${html}</form>`;
  d.returnValue = '';
  d.showModal();
  return new Promise(ok => { d.onclose = () => ok(d.returnValue); });
}
const frage = (titel, txt, ja, gefahr) => dialog(`<h2>${esc(titel)}</h2><p>${esc(txt)}</p><div class="knopfe"><button value="">Abbrechen</button><button value="ja" class="${gefahr ? 'gefahr' : 'voll'}">${esc(ja)}</button></div>`).then(v => v === 'ja');
const meldung = (titel, txt) => dialog(`<h2>${esc(titel)}</h2><p>${esc(txt)}</p><div class="knopfe"><button class="voll" value="ok">OK</button></div>`);

/* ---------- 6. Startseite ---------- */
function start() {
  const h = heute(), mo = montag(h), a = zwischen(mo, plus(mo, 6)), s = summen(a), z = zielFuer(mo), v = zielVorschlag(mo);
  const proTag = TAGE.map((_, i) => summe(a.filter(t => t.datum === plus(mo, i)), t => t.dauer)), max = Math.max(60, ...proTag);
  const pz = (x, y) => y ? Math.min(100, x / y * 100) : 0;
  const balken = (x, y, n) => `<div class="balken" role="progressbar" aria-label="${n}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pz(x, y))}"><i style="width:${pz(x, y)}%"></i></div>`;
  const pt = naechsterTag();
  const fertig = s.min >= z.min && s.n >= z.n;
  let info = '';
  if (fertig) info = 'Wochenziel erreicht. Stark!';
  else if (W[mo]?.erholung) info = 'Erholungswoche: locker bleiben.';
  else if (h < E.start) info = `Die Steigerung startet am ${datum(E.start)} (KW ${kw(E.start).w}).`;
  const seit = E.letzteSicherung || (T.length ? Math.min(...T.map(t => t.erstellt || Date.now())) : null);
  const sichern = seit && Date.now() - seit > 14 * 864e5;
  app.innerHTML = `<section class="woche"><h1>Woche ${kw(h).w}</h1><span class="klein">${datum(mo)} bis ${datum(plus(mo, 6))}</span>
    <div class="ziele"><div><b>${dauer(s.min)}</b><span class="klein">von ${dauer(z.min)} Stunden</span>${balken(s.min, z.min, 'Stundenziel')}</div>
    <div><b>${s.n}</b><span class="klein">von ${z.n} Trainings</span>${balken(s.n, z.n, 'Trainingsziel')}</div></div>
    <div class="tage">${proTag.map((m, i) => `<div class="${plus(mo, i) === h ? 'heute' : ''}" title="${TAGE[i]}: ${dauer(m)} h">${m ? dauer(m) : ''}<i style="height:${m / max * 56}px"></i><span>${TAGE[i]}</span></div>`).join('')}</div>
    ${info ? `<p>${esc(info)}</p>` : ''}</section>
    <a class="btn voll gross" href="#neu">Training eintragen</a>
    ${pt == null ? '' : `<section class="karte"><h3>${pt > 1 ? 'Wenn Zeit ist: ' : 'Als Nächstes: '}${esc(E.plan[pt].name)}</h3><p class="klein">${E.plan[pt].uebungen.map(u => esc(u.name)).join(', ')}</p><div class="knopfe"><button data-a="plan-start" data-v="${pt}">Diesen Tag starten</button></div></section>`}
    ${v ? `<section class="karte"><h3>Vorschlag für KW ${kw(mo).w}: ${esc(v.titel)}</h3><p>${dauer(v.min)} Stunden und ${v.n} ${v.n === 1 ? 'Training' : 'Trainings'}</p><p class="klein">${esc(v.grund)}</p><div class="knopfe"><button class="voll" data-a="vorschlag-ja">Übernehmen</button><button data-a="vorschlag-nein">Ziel nicht ändern</button></div></section>` : ''}
    ${sichern ? `<section class="karte"><h3>Zeit für eine Sicherung</h3><p>${E.letzteSicherung ? `Deine letzte Sicherung war am ${datum(iso(new Date(E.letzteSicherung)))}.` : 'Du hast deine Trainings noch nie gesichert.'}</p><div class="knopfe"><button class="voll" data-a="json">Jetzt sichern</button></div></section>` : ''}
    ${installEvent ? `<section class="karte"><h3>App installieren</h3><p>Lege das Trainingstagebuch auf deinen Startbildschirm.</p><div class="knopfe"><button class="voll" data-a="install">Installieren</button></div></section>` : ''}
    <h2>Letzte Einträge</h2>${T.length ? `<ul class="liste">${T.slice(0, 5).map(eintrag).join('')}</ul>` : '<p class="leer">Noch nichts eingetragen. Tippe auf „Training eintragen“.</p>'}`;
}

/* ---------- 7. Training eintragen und bearbeiten ---------- */
const ENTWURF = 'tt-entwurf';
const merkeEntwurf = () => { try { localStorage.setItem(ENTWURF, JSON.stringify(F)); } catch (e) { /* ohne Entwurf weiter */ } };
const loescheEntwurf = () => { F = null; try { localStorage.removeItem(ENTWURF); } catch (e) { /* egal */ } };
function formular(id) {
  const t = id && T.find(x => x.id === id);
  if (id && !t) { location.hash = '#verlauf'; return; }
  let e = null;
  try { e = JSON.parse(localStorage.getItem(ENTWURF)); } catch (x) { /* kein Entwurf */ }
  if (e && e.id === (id || null) && Array.isArray(e.uebungen)) { F = e; F.cardio ||= []; F.wieder = true; }
  else if (t) F = {id: t.id, datum: t.datum, sport: t.sport, std: String(Math.floor(t.dauer / 60)), min: String(t.dauer % 60), distanz: text(t.distanz), hm: text(t.hm), puls: text(t.puls),
    anstrengung: t.anstrengung || 0, befinden: t.befinden || 0, notiz: t.notiz || '', uebungen: (t.uebungen || []).map(u => ({name: u.name, saetze: u.saetze.map(s => ({wdh: text(s.wdh), kg: text(s.kg)}))})), cardio: (t.cardio || []).map(cardioZuText), planTag: t.planTag || 0};
  else F = {id: null, datum: heute(), sport: '', std: '', min: '', distanz: '', hm: '', puls: '', anstrengung: 0, befinden: 0, notiz: '', uebungen: [], cardio: []};
  zeichneFormular();
}
function zeichneFormular(fehler) {
  const s = F.sport ? sport(F.sport) : null, hat = f => s && (s.felder.includes(f) || (f === 'kraft' ? F.uebungen.length || F.cardio.length : F.id && F[f]));
  const wahl = E.sportarten.filter(x => !x.aus || x.id === F.sport);
  const namen = [...new Set(T.flatMap(t => (t.uebungen || []).map(u => u.name)))].sort((a, b) => a.localeCompare(b, 'de'));
  const zf = (k, n, m) => hat(k) ? `<label>${n}<input id="f-${k}" data-f="${k}" inputmode="${m}" autocomplete="off" value="${esc(F[k])}"></label>` : '';
  app.innerHTML = `<h1>${F.id ? 'Training bearbeiten' : 'Training eintragen'}</h1>
    ${F.wieder ? '<div class="karte">Dein nicht gespeicherter Entwurf ist wieder da.<div class="knopfe"><button data-a="verwerfen">Entwurf verwerfen</button></div></div>' : ''}
    <label>Datum (${TAGE[gueltig(F.datum) ? wtag(F.datum) : 0]}, ${gueltig(F.datum) ? datum(F.datum) : ''})<input id="f-datum" type="date" data-f="datum" max="${heute()}" value="${esc(F.datum)}"></label>
    <div class="feld"><div class="titel">Sportart</div><div class="gitter">${wahl.map(x => `<button type="button" data-a="sport" data-v="${esc(x.id)}" aria-pressed="${x.id === F.sport}">${punkt(x)}${esc(x.name)}</button>`).join('')}</div></div>
    ${s ? `<div class="feld"><div class="titel">Dauer</div><div class="zeile"><label class="klein">Stunden<input id="f-std" data-f="std" inputmode="numeric" autocomplete="off" value="${esc(F.std)}"></label><label class="klein">Minuten<input id="f-min" data-f="min" inputmode="numeric" autocomplete="off" value="${esc(F.min)}"></label></div>
      <div class="knopfe" style="margin-top:8px">${[30, 45, 60, 90, 120, 180].map(m => `<button type="button" data-a="dauer" data-v="${m}">${dauer(m)}</button>`).join('')}</div></div>
    ${hat('kraft') ? kraftFelder() : ''}
    <div class="feld zeile">${zf('distanz', 'Distanz (km)', 'decimal')}${zf('hm', 'Höhenmeter', 'numeric')}</div>
    ${hat('puls') ? `<div class="feld">${zf('puls', 'Durchschnittspuls', 'numeric')}</div>` : ''}
    <div class="feld"><div class="titel">Anstrengung (1 leicht, 10 maximal)</div><div class="skala">${Array.from({length: 10}, (_, i) => `<button type="button" data-a="anstrengung" data-v="${i + 1}" aria-pressed="${F.anstrengung === i + 1}">${i + 1}</button>`).join('')}</div></div>
    <div class="feld"><div class="titel">Befinden</div><div class="stimm">${BEFINDEN.slice(1).map((b, i) => `<button type="button" data-a="befinden" data-v="${i + 1}" aria-pressed="${F.befinden === i + 1}">${b}</button>`).join('')}</div></div>
    <label class="feld">Notiz<textarea id="f-notiz" data-f="notiz" maxlength="2000">${esc(F.notiz)}</textarea></label>` : ''}
    <datalist id="namen">${namen.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <p class="fehler" id="fehler" role="alert">${esc(fehler || '')}</p>
    ${F.id ? '<button class="gefahr" data-a="loeschen">Training löschen</button>' : ''}
    <div class="speichern"><button data-a="abbrechen">Abbrechen</button>${s ? '<button class="voll" data-a="speichern">Speichern</button>' : ''}</div>`;
}
function kraftFelder() {
  const letztes = !F.uebungen.length && !F.cardio.length && T.find(t => t.sport === F.sport && t.id !== F.id && (t.uebungen?.length || t.cardio?.length));
  const leer = !F.id && !F.cardio.length && F.uebungen.every(u => !u.name.trim());
  return `<div class="feld">${leer ? `<div class="titel">Trainingsplan</div><div class="gitter" style="margin-bottom:18px">${E.plan.map((d, i) => d.uebungen.length ? `<button type="button" data-a="plan-laden" data-v="${i}">${esc(d.name)}</button>` : '').join('')}</div>` : ''}<div class="titel">Übungen</div>${F.planTag && !F.id ? '<p class="klein">Aus deinem Plan vorausgefüllt. Ändere beim Eintragen, was du wirklich geschafft hast, und entferne, was du auslässt.</p>' : ''}${letztes ? `<button type="button" data-a="wiederholen" data-v="${esc(letztes.id)}">Übungen vom ${datum(letztes.datum)} laden, leicht gesteigert</button>` : ''}
  ${F.uebungen.map((u, i) => {
    const v = kraftVorschlag(u.name, F.datum, F.id);
    return `<div class="uebung"><div class="zeile"><label>Übung ${i + 1}<input id="u-${i}" data-u="${i}" list="namen" maxlength="80" autocomplete="off" value="${esc(u.name)}"></label><button type="button" class="link" style="flex:none" data-a="uebung-weg" data-i="${i}">Entfernen</button></div>
    ${u.plan ? `<div class="tipp"><b>Plan: ${esc(u.plan)}</b><br>${v ? `Letztes Mal (${datum(v.datum)}): ${satzText(v.letzte)}` : 'Noch kein Gewicht bekannt. Nimm eines, bei dem am Ende noch etwa 2 saubere Wiederholungen gehen.'}</div>` : v ? `<div class="tipp">Letztes Mal (${datum(v.datum)}): ${satzText(v.letzte)}<br><b>Heute: ${satzText(v.neu)}</b><br><span class="klein">${esc(v.grund)}</span><div class="knopfe" style="margin-top:8px"><button type="button" data-a="uebernehmen" data-i="${i}">Vorschlag eintragen</button></div></div>` : ''}
    <div class="satz kopf"><span></span><span>Wdh.</span><span>Gewicht (kg)</span><span></span></div>
    ${u.saetze.map((s, j) => `<div class="satz"><b>${j + 1}</b><input id="s-${i}-${j}-w" aria-label="Satz ${j + 1} Wiederholungen" data-s="${i},${j},wdh" inputmode="numeric" autocomplete="off" value="${esc(s.wdh)}"><input id="s-${i}-${j}-k" aria-label="Satz ${j + 1} Gewicht in kg" data-s="${i},${j},kg" inputmode="decimal" autocomplete="off" value="${esc(s.kg)}"><button type="button" aria-label="Satz ${j + 1} entfernen" data-a="satz-weg" data-i="${i}" data-j="${j}">✕</button></div>`).join('')}
    <button type="button" style="margin-top:10px;width:100%" data-a="satz" data-i="${i}">+ Satz</button></div>`;
  }).join('')}<button type="button" style="margin-top:10px;width:100%" data-a="uebung">+ Übung</button></div>
  <div class="feld"><div class="titel">Cardio-Geräte</div>${F.cardio.map((c, i) => {
    const v = c.plan ? null : cardioVorschlag(c.name, F.datum, F.id);
    return `<div class="uebung"><div class="zeile"><label>Gerät<input id="c-${i}-name" data-c="${i},name" list="geraete" maxlength="80" autocomplete="off" value="${esc(c.name)}"></label><button type="button" class="link" style="flex:none" data-a="cardio-weg" data-i="${i}">Entfernen</button></div>
    ${v ? `<div class="tipp">Letztes Mal (${datum(v.datum)}): ${cardioText(v.letzte)}<br><b>Heute: ${cardioText(v.neu)}</b><br><span class="klein">${esc(v.grund)}</span><div class="knopfe" style="margin-top:8px"><button type="button" data-a="cardio-uebernehmen" data-i="${i}">Vorschlag eintragen</button></div></div>` : ''}
    <div class="cardio"><label class="klein">Minuten<input id="c-${i}-min" data-c="${i},min" inputmode="numeric" autocomplete="off" value="${esc(c.min)}"></label><label class="klein">Menge<input id="c-${i}-menge" data-c="${i},menge" inputmode="decimal" autocomplete="off" value="${esc(c.menge)}"></label><label class="klein">Einheit<select id="c-${i}-einheit" data-c="${i},einheit">${EINHEITEN.map(e => `<option ${e === c.einheit ? 'selected' : ''}>${e}</option>`).join('')}</select></label></div></div>`;
  }).join('')}<div class="knopfe">${['Stiegen steigen', 'Rudern', 'Radfahren'].map(g => `<button type="button" data-a="cardio" data-v="${g}">+ ${g}</button>`).join('')}<button type="button" data-a="cardio" data-v="">+ Anderes Gerät</button></div>
  <datalist id="geraete">${[...new Set([...GERAETE, ...T.flatMap(t => (t.cardio || []).map(c => c.name))])].map(g => `<option value="${esc(g)}">`).join('')}</datalist></div>`;
}
const zuText = s => s.map(x => ({wdh: text(x.wdh), kg: text(x.kg)}));

// Prüft das Formular und baut daraus einen Eintrag; wirft bei Fehlern eine verständliche Meldung
function baue() {
  const f = (k, n, max, ganz) => { const v = lies(F[k], ganz); if (Number.isNaN(v) || v > max) throw Error(`${n}: Bitte eine Zahl bis ${zahl(max)} eingeben.`); return v || null; };
  if (!gueltig(F.datum)) throw Error('Bitte ein gültiges Datum wählen.');
  if (F.datum > heute()) throw Error('Das Datum liegt in der Zukunft.');
  let m = (f('std', 'Stunden', 24, true) || 0) * 60 + (f('min', 'Minuten', 1440, true) || 0);
  const cardio = [];
  for (const c of F.cardio) {
    if (!c.name.trim() && !c.min.trim() && !c.menge.trim()) continue;
    if (!c.name.trim()) throw Error('Bitte beim Cardio-Gerät einen Namen eingeben.');
    const min = lies(c.min, true), menge = lies(c.menge, c.einheit !== 'km');
    if (Number.isNaN(min) || min > 1440 || Number.isNaN(menge) || menge > 100000) throw Error(`${c.name}: Bitte Minuten und Menge prüfen.`);
    if (!min && !menge) throw Error(`${c.name}: Bitte Minuten oder Menge eingeben.`);
    cardio.push({name: c.name.trim(), min: min || null, menge: menge || null, einheit: c.einheit});
  }
  // Reines Cardio ohne Gesamtdauer: Minuten der Geräte zusammenzählen
  if (!m && cardio.length && cardio.every(c => c.min) && !F.uebungen.some(u => u.name.trim() || u.saetze.some(x => x.wdh.trim() || x.kg.trim()))) m = summe(cardio, c => c.min);
  if (!m) throw Error('Bitte die Dauer eingeben.');
  if (m > 1440) throw Error('Die Dauer darf höchstens 24 Stunden sein.');
  const alt = T.find(t => t.id === F.id), s = sport(F.sport), hat = k => s.felder.includes(k) || F.id;
  const t = {id: F.id || neueId(), datum: F.datum, sport: F.sport, dauer: m,
    distanz: hat('distanz') ? f('distanz', 'Distanz', 2000) : null, hm: hat('hm') ? f('hm', 'Höhenmeter', 30000, true) : null, puls: hat('puls') ? f('puls', 'Puls', 250, true) : null,
    anstrengung: F.anstrengung || null, befinden: F.befinden || null, notiz: F.notiz.trim(), erstellt: alt?.erstellt || Date.now(), geaendert: Date.now()};
  const ueb = [];
  for (const u of F.uebungen) {
    const saetze = [];
    for (const x of u.saetze) {
      if (!x.wdh.trim() && !x.kg.trim()) continue;
      const w = lies(x.wdh, true), k = lies(x.kg) ?? 0;
      if (!w || w > 1000 || Number.isNaN(k) || k > 1000) throw Error(`${u.name || 'Übung'}: Bitte bei jedem Satz Wiederholungen und Gewicht prüfen.`);
      saetze.push({wdh: w, kg: k});
    }
    if (!u.name.trim() && !saetze.length) continue;
    if (!u.name.trim()) throw Error('Bitte bei jeder Übung einen Namen eingeben.');
    if (!saetze.length && u.plan) continue;       // geplante, aber nicht gemachte Übung
    if (!saetze.length) throw Error(`${u.name}: Bitte mindestens einen Satz eintragen.`);
    ueb.push({name: u.name.trim(), saetze});
  }
  if (ueb.length) t.uebungen = ueb;
  if (cardio.length) t.cardio = cardio;
  if (F.planTag && (ueb.length || cardio.length)) t.planTag = F.planTag;
  return t;
}

/* ---------- 8. Verlauf ---------- */
function verlauf() {
  const a = T.filter(t => !S.filter || t.sport === S.filter);
  let k = `<h1>Verlauf</h1>${umschalt('ansicht', S.verlauf, [['liste', 'Liste'], ['kalender', 'Kalender']])}${sportWahl('v-sport', S.filter)}`;
  if (S.verlauf === 'liste') {
    let m = '';
    k += a.length ? a.slice(0, S.menge).map(t => {
      const n = t.datum.slice(0, 7), kopf = n === m ? '' : `${m ? '</ul>' : ''}<h2>${MONATE[+n.slice(5) - 1]} ${n.slice(0, 4)}</h2><ul class="liste">`;
      m = n; return kopf + eintrag(t);
    }).join('') + '</ul>' + (a.length > S.menge ? '<p><button data-a="mehr" style="width:100%">Mehr anzeigen</button></p>' : '') : '<p class="leer">Keine Einträge vorhanden.</p>';
  } else {
    S.monat ||= heute().slice(0, 7);
    const eins = S.monat + '-01', leer = wtag(eins), tage = new Date(+S.monat.slice(0, 4), +S.monat.slice(5), 0).getDate();
    k += `<div class="blatt"><button data-a="monat" data-v="-1" aria-label="Voriger Monat">‹</button><b>${MONATE[+S.monat.slice(5) - 1]} ${S.monat.slice(0, 4)}</b><button data-a="monat" data-v="1" aria-label="Nächster Monat">›</button></div><div class="kal">${TAGE.map(t => `<span class="wt">${t}</span>`).join('')}${'<span></span>'.repeat(leer)}`;
    for (let i = 0; i < tage; i++) {
      const d = plus(eins, i), x = a.filter(t => t.datum === d);
      k += `<button data-a="tag" data-v="${d}" class="${d === heute() ? 'heute' : ''}" aria-pressed="${d === S.tag}" aria-label="${datum(d)}, ${x.length} Trainings">${i + 1}<span class="pkte">${x.slice(0, 3).map(t => punkt(sport(t.sport))).join('')}</span></button>`;
    }
    k += '</div>';
    if (S.tag?.startsWith(S.monat)) { const x = a.filter(t => t.datum === S.tag); k += `<h2>${TAGE[wtag(S.tag)]}, ${datum(S.tag)}</h2>${x.length ? `<ul class="liste">${x.map(eintrag).join('')}</ul>` : '<p>Kein Training an diesem Tag.</p>'}${S.tag <= heute() ? `<p><button data-a="neu-am" data-v="${S.tag}">Training an diesem Tag eintragen</button></p>` : ''}`; }
    else k += '<p class="klein">Tippe auf einen Tag, um die Trainings zu sehen.</p>';
  }
  app.innerHTML = k;
}

/* ---------- 9. Auswertung ---------- */
function zeitraum(art, d, n = 0) {
  if (art === 'woche') { const a = plus(montag(d), 7 * n), k = kw(a); return {a, e: plus(a, 6), name: `KW ${k.w}/${k.j}`, kurz: 'KW ' + k.w}; }
  if (art === 'monat') { const x = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1 + n, 1, 12), a = iso(x); return {a, e: iso(new Date(x.getFullYear(), x.getMonth() + 1, 0, 12)), name: `${MONATE[x.getMonth()]} ${x.getFullYear()}`, kurz: MONATE[x.getMonth()].slice(0, 3)}; }
  const j = +d.slice(0, 4) + n; return {a: j + '-01-01', e: j + '-12-31', name: String(j), kurz: String(j)};
}
function vergleich(art, d) {
  const z = zeitraum(art, d), v = zeitraum(art, d, -1), h = heute(), laeuft = h >= z.a && h < z.e;
  let ve = v.e;
  if (laeuft) {                 // laufender Zeitraum: gleicher Stand im vorigen
    if (art === 'jahr') { ve = v.a.slice(0, 4) + h.slice(4); if (!gueltig(ve)) ve = v.a.slice(0, 4) + '-02-28'; }
    else { ve = plus(v.a, tageZw(z.a, h)); if (ve > v.e) ve = v.e; }
  }
  return {z, v, ve, laeuft, jetzt: summen(zwischen(z.a, z.e, S.aSport)), vor: summen(zwischen(v.a, ve, S.aSport))};
}
const METRIK = {min: ['Stunden', dauer, 'h'], km: ['Kilometer', x => zahl(x, 1), 'km'], hm: ['Höhenmeter', x => zahl(x), 'hm']};
function auswertung() {
  S.bezug ||= heute();
  const g = vergleich(S.art, S.bezug), anzahl = {woche: 8, monat: 6, jahr: 5}[S.art];
  const diff = k => {
    const [, f, e] = METRIK[k], d = g.jetzt[k] - g.vor[k], p = g.vor[k] ? ` (${d >= 0 ? '+' : '−'}${zahl(Math.abs(d / g.vor[k] * 100))} %)` : '';
    if (!g.jetzt[k] && !g.vor[k]) return '<span class="klein">kein Vergleich</span>';
    return `<span class="${d > 0 ? 'auf' : 'klein'}">${Math.abs(d) < .05 ? 'gleich wie davor' : `${d > 0 ? '▲ +' : '▼ −'}${f(Math.abs(d))} ${e}${p}`}</span>`;
  };
  const b = Array.from({length: anzahl}, (_, i) => { const z = zeitraum(S.art, S.bezug, i - anzahl + 1); return {...z, v: summen(zwischen(z.a, z.e, S.aSport))[S.metrik]}; });
  const max = Math.max(...b.map(x => x.v)) || 1;
  app.innerHTML = `<h1>Auswertung</h1>${umschalt('art', S.art, [['woche', 'Woche'], ['monat', 'Monat'], ['jahr', 'Jahr']])}${sportWahl('a-sport', S.aSport)}
    <div class="blatt"><button data-a="blatt" data-v="-1" aria-label="Zurück">‹</button><b>${g.z.name}</b><button data-a="blatt" data-v="1" aria-label="Weiter" ${g.z.e >= heute() ? 'disabled style="opacity:.3"' : ''}>›</button></div>
    <div class="werte">${Object.keys(METRIK).map(k => `<div><span>${METRIK[k][0]}</span><b>${METRIK[k][1](g.jetzt[k])}</b>${diff(k)}</div>`).join('')}<div><span>Trainings</span><b>${g.jetzt.n}</b><span class="klein">davor ${g.vor.n}</span></div></div>
    <p class="klein">Vergleich mit ${datum(g.v.a)} bis ${datum(g.ve)}${g.laeuft ? ', also dem gleichen Stand davor' : ''}.</p>
    <h2>Verlauf</h2>${umschalt('metrik', S.metrik, Object.keys(METRIK).map(k => [k, METRIK[k][0]]))}
    <div class="saeulen">${b.map(x => `<button data-a="saeule" data-v="${x.a}" class="${x.a === g.z.a ? 'aktiv' : ''}" aria-label="${x.name}: ${METRIK[S.metrik][1](x.v)} ${METRIK[S.metrik][2]}">${x.v ? METRIK[S.metrik][1](S.metrik === 'km' ? Math.round(x.v) : x.v) : ''}<i style="height:${x.v / max * 150}px"></i><span>${x.kurz.replace('KW ', '')}</span></button>`).join('')}</div>
    ${S.art === 'woche' ? '<p class="klein">Zahlen unten: Kalenderwochen</p>' : ''}${fortschritt()}`;
}
function fortschritt() {
  const h = heute(), a = plus(h, -27), v = plus(h, -55), ve = plus(h, -28);
  const sp = E.sportarten.filter(s => !S.aSport || s.id === S.aSport);
  const zeilen = sp.filter(s => s.wert).map(s => {
    const n = leistung(zwischen(a, h, s.id), s.wert), o = leistung(zwischen(v, ve, s.id), s.wert);
    if (!n) return '';
    let d = `<span class="klein">noch kein Vergleich</span>`;
    if (o && n.n > 1 && o.n > 1) { let p = (n.v / o.v - 1) * 100; if (s.wert === 'tempo') p = (o.v / n.v - 1) * 100;
      d = Math.abs(p) < 1 ? '<span class="klein">gleichbleibend</span>' : `<span class="${p > 0 ? 'auf' : 'klein'}">${p > 0 ? '▲' : '▼'} ${zahl(Math.abs(p))} % ${p > 0 ? 'schneller' : 'langsamer'}</span>`; }
    return `<div class="paar"><span>${punkt(s)} ${esc(s.name)}</span><span><b>${wertText(n.v, s.wert)}</b><br>${d}</span></div>`;
  }).join('');
  const kraft = {};
  for (const t of [...T].reverse()) if (!S.aSport || t.sport === S.aSport) for (const u of t.uebungen || []) {
    const top = Math.max(...u.saetze.map(s => s.kg)), wdh = Math.max(...u.saetze.map(s => s.wdh)), k = u.name.trim().toLowerCase(), x = kraft[k] ||= {name: u.name, erst: top, max: 0, wdh: 0, d: t.datum};
    x.max = Math.max(x.max, top); x.wdh = Math.max(x.wdh, wdh);
  }
  const geraet = {};
  for (const t of T) if (!S.aSport || t.sport === S.aSport) for (const c of t.cardio || []) {
    const k = c.name.trim().toLowerCase() + (c.menge ? c.einheit : ''), x = geraet[k];
    if (!x || (c.menge || c.min) > (x.menge || x.min)) geraet[k] = {...c, d: t.datum};
  }
  const cr = Object.values(geraet).map(x => `<div class="paar"><span>${esc(x.name)}</span><span><b>${cardioText(x)}</b><br><span class="klein">${datum(x.d)}</span></span></div>`).join('');
  const kr = Object.values(kraft).map(x => `<div class="paar"><span>${esc(x.name)}</span><span><b>${x.max ? zahl(x.max, 2) + ' kg' : x.wdh + ' Wiederholungen'}</b><br><span class="${x.max > x.erst ? 'auf' : 'klein'}">${x.max > x.erst ? `▲ +${zahl(x.max - x.erst, 2)} kg` : 'Bestwert'} seit ${datum(x.d)}</span></span></div>`).join('');
  const rek = sp.map(s => {
    const l = T.filter(t => t.sport === s.id); if (!l.length || s.felder.includes('kraft')) return '';
    return `<h3 style="margin-top:16px">${punkt(s)} ${esc(s.name)}</h3>` + REKORDE.map(([k, n, f]) => { const m = l.reduce((x, y) => (y[k] || 0) > (x[k] || 0) ? y : x); return m[k] ? `<div class="paar"><span>${n}</span><span><b>${f(m[k])}</b><br><span class="klein">${datum(m.datum)}</span></span></div>` : ''; }).join('');
  }).join('');
  return `<h2>Werde ich besser?</h2><p class="klein">Letzte 4 Wochen im Vergleich zu den 4 Wochen davor. Pausen und Gelände zählen mit, daher nur als Richtwert.</p>${zeilen || '<p>Trage Distanz oder Höhenmeter ein, dann erscheint hier dein Trend.</p>'}
    ${kr ? `<h2>Kraft: Bestwerte</h2>${kr}` : ''}${cr ? `<h2>Cardio-Geräte: Bestwerte</h2>${cr}` : ''}${rek ? `<h2>Bestleistungen</h2>${rek}` : ''}`;
}

/* ---------- 10. Einstellungen ---------- */
let schutz = null;
function einstellungen() {
  const z = zielFuer(montag(heute()));
  const zf = (id, n, v, m = 'numeric') => `<label>${n}<input id="${id}" inputmode="${m}" autocomplete="off" value="${esc(text(v))}"></label>`;
  app.innerHTML = `<h1>Einstellungen</h1>
    <h2>Wochenziel</h2><div class="zeile">${zf('e-std', 'Stunden', +(z.min / 60).toFixed(2), 'decimal')}${zf('e-n', 'Trainings', z.n)}</div>
    <h2>Steigerung</h2><label class="check"><input type="checkbox" id="e-steigern" ${E.steigern ? 'checked' : ''}>Jede Woche ein neues Ziel vorschlagen</label>
    <div class="zeile feld"><label>Start am Montag<input type="date" id="e-start" value="${E.start}"></label>${zf('e-max', 'Höchstens Stunden', +(E.maxMin / 60).toFixed(2), 'decimal')}</div>
    <p class="klein">Aktueller Start: ${datum(E.start)}, KW ${kw(E.start).w}. Ziel geschafft: rund 5 % mehr. Jede vierte Woche ist zur Erholung leichter. Du entscheidest immer selbst.</p>
    <div class="feld"><div class="titel">Krafttraining</div><div class="zeile">${zf('e-wmin', 'Wdh. von', E.wdhMin)}${zf('e-wmax', 'Wdh. bis', E.wdhMax)}${zf('e-kg', 'Schritt (kg)', E.kgSchritt, 'decimal')}</div></div>
    <p class="fehler" id="fehler" role="alert"></p><button class="voll" data-a="ziel-speichern" style="width:100%">Ziel und Steigerung speichern</button>
    <h2>Trainingsplan</h2><ul class="liste">${E.plan.map((d, i) => `<li class="zeile" style="align-items:center;padding:6px 0"><span>${esc(d.name)}<br><span class="klein">${d.uebungen.length} Übungen</span></span><a class="btn" style="flex:none" href="#plan-${i + 1}">Ändern</a></li>`).join('')}</ul>
    <h2>Sportarten</h2><ul class="liste">${E.sportarten.map(s => `<li class="zeile" style="align-items:center;padding:6px 0"><span>${punkt(s)} ${esc(s.name)}${s.aus ? ' <span class="klein">(ausgeblendet)</span>' : ''}</span><button data-a="sport-edit" data-v="${esc(s.id)}" style="flex:none">Ändern</button></li>`).join('')}</ul><p><button data-a="sport-neu" style="width:100%">+ Sportart hinzufügen</button></p>
    <h2>Darstellung</h2>${umschalt('theme', E.theme, [['auto', 'Wie Handy'], ['light', 'Hell'], ['dark', 'Dunkel']])}
    <h2>Datensicherung</h2><p>${T.length} ${T.length === 1 ? 'Training' : 'Trainings'} gespeichert. Letzte Sicherung: ${E.letzteSicherung ? datum(iso(new Date(E.letzteSicherung))) : 'noch keine'}.</p>
    <div class="gitter"><button data-a="json" class="voll">Sicherung speichern (JSON)</button>${kannTeilen() ? '<button data-a="teilen">Sicherung teilen, z. B. an Drive</button>' : ''}<button data-a="csv">Tabelle für Excel (CSV)</button><button data-a="import">Sicherung einlesen (JSON)</button></div>
    <input type="file" id="datei" accept=".json,application/json,text/plain" hidden>
    <p class="klein">Deine Daten liegen nur in diesem Browser auf diesem Gerät. Wenn du die Browserdaten löschst, sind sie weg. Nur eine Sicherungsdatei schützt davor.</p>
    <p class="klein">Schutz vor automatischem Löschen: ${schutz === true ? 'aktiv' : schutz === false ? 'vom Browser noch nicht zugesagt' : 'nicht feststellbar'}.</p>
    ${installEvent ? '<button data-a="install">App installieren</button>' : ''}<p class="klein">Version 5</p>`;
}
let P = null;            // Plantag in Bearbeitung
function planSeite(nr) {
  if (!E.plan[nr]) { location.hash = '#einstellungen'; return; }
  const d = E.plan[nr];
  P = {nr, name: d.name, cardio: text(d.cardio || null), uebungen: d.uebungen.map(u => ({name: u.name, saetze: text(u.saetze), von: text(u.von), bis: text(u.bis), schritt: text(u.schritt)}))};
  zeichnePlan();
}
function zeichnePlan() {
  const namen = [...new Set([...T.flatMap(t => (t.uebungen || []).map(u => u.name)), ...E.plan.flatMap(d => d.uebungen.map(u => u.name))])].sort((a, b) => a.localeCompare(b, 'de'));
  const f = (i, k, n, m) => `<label class="klein">${n}<input id="p-${i}-${k}" data-p="${i},${k}" inputmode="${m}" autocomplete="off" value="${esc(P.uebungen[i][k])}"></label>`;
  app.innerHTML = `<h1>Plantag ändern</h1><label>Name<input id="p-name" data-p="name" maxlength="60" value="${esc(P.name)}"></label>
    <label class="feld">Stiegen steigen zum Aufwärmen (Minuten)<input id="p-cardio" data-p="cardio" inputmode="numeric" autocomplete="off" value="${esc(P.cardio)}"></label>
    ${P.uebungen.map((u, i) => `<div class="uebung"><div class="zeile"><label>Übung ${i + 1}<input id="p-${i}-name" data-p="${i},name" list="p-namen" maxlength="80" autocomplete="off" value="${esc(u.name)}"></label><button type="button" class="link" style="flex:none" data-a="plan-weg" data-i="${i}">Entfernen</button></div><div class="planzeile">${f(i, 'saetze', 'Sätze', 'numeric')}${f(i, 'von', 'Wdh. von', 'numeric')}${f(i, 'bis', 'Wdh. bis', 'numeric')}${f(i, 'schritt', '+ kg', 'decimal')}</div></div>`).join('')}
    <button type="button" data-a="plan-neu" style="width:100%">+ Übung</button><p class="klein">„+ kg“ ist der Schritt, um den die App das Gewicht erhöht.</p>
    <datalist id="p-namen">${namen.map(n => `<option value="${esc(n)}">`).join('')}</datalist><p class="fehler" id="fehler" role="alert"></p>
    <div class="speichern"><button data-a="plan-abbrechen">Abbrechen</button><button class="voll" data-a="plan-speichern">Speichern</button></div>`;
}
function bauePlan() {
  const f = (v, n, min, max, ganz) => { const x = lies(v, ganz); if (x == null || Number.isNaN(x) || x < min || x > max) throw Error(`${n}: Bitte eine Zahl von ${text(min)} bis ${max} eingeben.`); return x; };
  if (!P.name.trim()) throw Error('Bitte einen Namen eingeben.');
  const uebungen = P.uebungen.filter(u => u.name.trim()).map(u => {
    const n = u.name.trim(), x = U(n, f(u.saetze, n + ', Sätze', 1, 20, true), f(u.von, n + ', Wdh. von', 1, 200, true), f(u.bis, n + ', Wdh. bis', 1, 200, true), f(u.schritt, n + ', + kg', .25, 50));
    if (x.von >= x.bis) throw Error(`${n}: „Wdh. bis“ muss größer sein als „Wdh. von“.`);
    return x;
  });
  return {name: P.name.trim(), cardio: P.cardio.trim() ? f(P.cardio, 'Stiegen steigen', 0, 600, true) : 0, uebungen};
}
async function sportBearbeiten(id) {
  const s = id ? E.sportarten.find(x => x.id === id) : {name: '', felder: ['distanz', 'hm', 'puls'], wert: ''}, n = T.filter(t => t.sport === id).length;
  const v = await dialog(`<h2>${id ? 'Sportart ändern' : 'Neue Sportart'}</h2><label>Name<input id="d-name" maxlength="40" value="${esc(s.name)}"></label>
    <div class="feld"><div class="titel">Diese Felder anzeigen</div>${Object.entries(FELDER).map(([k, t]) => `<label class="check"><input type="checkbox" id="d-${k}" ${s.felder.includes(k) ? 'checked' : ''}>${t}</label>`).join('')}</div>
    <label>Fortschritt messen an<select id="d-wert">${Object.entries(WERTE).map(([k, t]) => `<option value="${k}" ${k === s.wert ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    ${id ? `<label class="check"><input type="checkbox" id="d-aus" ${s.aus ? 'checked' : ''}>Beim Eintragen ausblenden</label>` : ''}
    <div class="knopfe"><button type="button" data-a="zu">Abbrechen</button><button value="ok" class="voll">Speichern</button>${id && !n ? '<button value="weg" class="gefahr">Löschen</button>' : ''}</div>${id && n ? `<p class="klein">Mit ${n} Einträgen verknüpft, daher nur ausblendbar.</p>` : ''}`);
  if (!v) return;
  const alt = klon(E.sportarten);
  if (v === 'weg') {
    if (!await frage('Sportart löschen?', `„${s.name}“ wird entfernt.`, 'Löschen', true)) return;
    E.sportarten = E.sportarten.filter(x => x.id !== id);
  } else {
    const name = $('#d-name').value.trim();
    if (!name) return meldung('Name fehlt', 'Bitte gib der Sportart einen Namen.');
    if (E.sportarten.some(x => x.id !== id && gleich(x.name, name))) return meldung('Schon vorhanden', `Die Sportart „${name}“ gibt es bereits.`);
    const neu = {id: id || neueId(), name, farbe: s.farbe || [1, 2, 3, 4, 5, 6, 7, 8].find(f => !E.sportarten.some(x => x.farbe === f)) || 0, felder: Object.keys(FELDER).filter(k => $('#d-' + k).checked), wert: $('#d-wert').value};
    if ($('#d-aus')?.checked) neu.aus = true;
    if (id) E.sportarten[E.sportarten.findIndex(x => x.id === id)] = neu; else E.sportarten.push(neu);
  }
  try { await speichereMeta(); toast('Gespeichert'); } catch (e) { E.sportarten = alt; fehlerSpeichern(e); }
  einstellungen();
}
function zielSpeichern() {
  const f = (id, n, min, max, ganz) => { const v = lies($(id).value, ganz); if (v == null || Number.isNaN(v) || v < min || v > max) throw Error(`${n}: Bitte eine Zahl von ${text(min)} bis ${max} eingeben.`); return v; };
  const neu = {min: Math.round(f('#e-std', 'Stunden', .5, 60) * 60), n: f('#e-n', 'Trainings', 1, 30, true)}, st = $('#e-start').value;
  if (!gueltig(st)) throw Error('Bitte ein gültiges Startdatum wählen.');
  const e = {...E, maxMin: Math.round(f('#e-max', 'Höchstens Stunden', .5, 80) * 60), wdhMin: f('#e-wmin', 'Wdh. von', 1, 50, true), wdhMax: f('#e-wmax', 'Wdh. bis', 1, 50, true), kgSchritt: f('#e-kg', 'Schritt', .25, 50), steigern: $('#e-steigern').checked, start: montag(st)};
  if (e.wdhMin >= e.wdhMax) throw Error('„Wdh. bis“ muss größer sein als „Wdh. von“.');
  if (e.maxMin < neu.min) throw Error('„Höchstens Stunden“ muss mindestens so groß sein wie das Wochenziel.');
  const mo = montag(heute()), z = zielFuer(mo), w = {...W};
  if (neu.min !== z.min || neu.n !== z.n) { if (mo < e.start && !Object.keys(W).length) e.ziel = neu; else w[mo] = neu; }
  return [e, w];
}

/* ---------- 11. Export und Import ---------- */
const sicherung = () => JSON.stringify({app: 'trainingstagebuch', version: 2, erstellt: new Date().toISOString(), einstellungen: E, wochenziele: W, trainings: T}, null, 1);
function csv() {
  const q = s => { s = String(s ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const z = [['Datum', 'Kalenderwoche', 'Sportart', 'Dauer (h:mm)', 'Dauer (Minuten)', 'Distanz (km)', 'Höhenmeter (hm)', 'Durchschnittspuls', 'Anstrengung (1-10)', 'Befinden', 'Übungen', 'Cardio-Geräte', 'Notiz']];
  for (const t of T) z.push([datum(t.datum), kw(t.datum).w, sport(t.sport).name, dauer(t.dauer), t.dauer, text(t.distanz), text(t.hm), text(t.puls), text(t.anstrengung), BEFINDEN[t.befinden || 0], (t.uebungen || []).map(u => `${u.name}: ${satzText(u.saetze)}`).join(' | '), (t.cardio || []).map(c => `${c.name}: ${cardioText(c)}`).join(' | '), t.notiz]);
  return '\ufeff' + z.map(r => r.map(q).join(';')).join('\r\n');
}
function herunterladen(inhalt, name, typ) {
  const u = URL.createObjectURL(new Blob([inhalt], {type: typ})), a = document.createElement('a');
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
// Als .txt, weil Android-Chrome das Teilen von .json-Dateien nicht überall erlaubt; der Import liest beides.
const teilDatei = () => new File([sicherung()], `Trainingstagebuch_${heute()}.txt`, {type: 'text/plain'});
function kannTeilen() { try { return !!navigator.canShare?.({files: [new File(['x'], 'x.txt', {type: 'text/plain'})]}); } catch (e) { return false; } }
async function gesichert() { E.letzteSicherung = Date.now(); await speichereMeta(); zeige(); }

// Übernimmt aus einer Datei nur, was wirklich passt
function pruefe(roh) {
  let d; try { d = JSON.parse(roh.replace(/^\ufeff/, '')); } catch (e) { throw Error('Die Datei ist keine gültige JSON-Datei.'); }
  if (d?.app !== 'trainingstagebuch' || !Array.isArray(d.trainings)) throw Error('Das ist keine Sicherung aus dem Trainingstagebuch.');
  if (d.version > 2) throw Error('Die Sicherung stammt aus einer neueren App-Version.');
  const n = (v, max) => typeof v === 'number' && v > 0 && v <= max ? v : null, str = (v, l) => typeof v === 'string' ? v.slice(0, l) : '';
  const idOk = v => typeof v === 'string' && /^[\w-]{1,60}$/.test(v), ids = new Set(), trainings = [];
  let kaputt = 0;
  for (const t of d.trainings) {
    if (!t || !idOk(t.id) || ids.has(t.id) || !gueltig(t.datum) || !idOk(t.sport) || !n(t.dauer, 1440)) { kaputt++; continue; }
    ids.add(t.id);
    const x = {id: t.id, datum: t.datum, sport: t.sport, dauer: Math.round(t.dauer), distanz: n(t.distanz, 2000), hm: n(t.hm, 30000), puls: n(t.puls, 250), anstrengung: n(t.anstrengung, 10), befinden: Number.isInteger(t.befinden) ? n(t.befinden, 5) : null, notiz: str(t.notiz, 2000), erstellt: n(t.erstellt, 9e15) || Date.now(), geaendert: n(t.geaendert, 9e15) || 0};
    const u = (Array.isArray(t.uebungen) ? t.uebungen : []).map(u => ({name: str(u?.name, 80).trim(), saetze: (Array.isArray(u?.saetze) ? u.saetze : []).filter(s => n(s?.wdh, 1000)).map(s => ({wdh: s.wdh, kg: n(s.kg, 1000) || 0}))})).filter(u => u.name && u.saetze.length);
    if (u.length) x.uebungen = u;
    const c = (Array.isArray(t.cardio) ? t.cardio : []).map(c => ({name: str(c?.name, 80).trim(), min: n(c?.min, 1440), menge: n(c?.menge, 100000), einheit: EINHEITEN.includes(c?.einheit) ? c.einheit : 'km'})).filter(c => c.name && (c.min || c.menge));
    if (c.length) x.cardio = c;
    if (Number.isInteger(t.planTag) && t.planTag > 0 && t.planTag < 20) x.planTag = t.planTag;
    trainings.push(x);
  }
  const e = d.einstellungen || {}, neu = klon(STANDARD);
  const sp = (Array.isArray(e.sportarten) ? e.sportarten : []).filter(s => s && idOk(s.id) && str(s.name, 40)).map(s => ({id: s.id, name: str(s.name, 40), farbe: FARBEN[s.farbe] ? +s.farbe : 0, felder: Object.keys(FELDER).filter(k => Array.isArray(s.felder) && s.felder.includes(k)), wert: s.wert in WERTE ? s.wert : '', ...(s.aus ? {aus: true} : {})}));
  if (sp.length) neu.sportarten = sp;
  for (const t of trainings) if (!neu.sportarten.some(s => s.id === t.sport)) neu.sportarten.push({id: t.sport, name: 'Unbekannt', farbe: 0, felder: Object.keys(FELDER), wert: ''});
  const ziel = z => z && n(z.min, 4800) && n(z.n, 30) ? {min: z.min, n: z.n, ...(z.erholung ? {erholung: true} : {})} : null;
  neu.ziel = ziel(e.ziel) || neu.ziel;
  for (const [k, m] of [['maxMin', 4800], ['wdhMin', 50], ['wdhMax', 50], ['kgSchritt', 50]]) neu[k] = n(e[k], m) || neu[k];
  if (gueltig(e.start)) neu.start = montag(e.start);
  if (typeof e.steigern === 'boolean') neu.steigern = e.steigern;
  if (['auto', 'light', 'dark'].includes(e.theme)) neu.theme = e.theme;
  neu.plan = !Array.isArray(e.plan) ? klon(E.plan) : e.plan.slice(0, 10).map((d, i) => ({name: str(d?.name, 60) || `Tag ${i + 1}`, cardio: n(d?.cardio, 600) || 0,
    uebungen: (Array.isArray(d?.uebungen) ? d.uebungen : []).filter(u => str(u?.name, 80).trim()).map(u => { const von = n(u.von, 200) || 8, bis = n(u.bis, 200) || 12; return U(str(u.name, 80).trim(), n(u.saetze, 20) || 3, von, bis > von ? bis : von + 1, n(u.schritt, 50) || 2.5); })}));
  const w = {}; for (const [k, z] of Object.entries(d.wochenziele || {})) if (gueltig(k) && montag(k) === k && ziel(z)) w[k] = ziel(z);
  return {trainings, kaputt, einstellungen: neu, wochenziele: w};
}
async function importiere(datei) {
  let d; try { d = pruefe(await datei.text()); } catch (e) { return meldung('Einlesen nicht möglich', e.message + ' Es wurde nichts verändert.'); }
  const v = await dialog(`<h2>Sicherung einlesen</h2><p>Die Datei enthält ${d.trainings.length} Trainings. Hier sind ${T.length} gespeichert.</p>${d.kaputt ? `<p class="fehler">${d.kaputt} fehlerhafte Einträge werden ausgelassen.</p>` : ''}
    <p><b>Zusammenführen:</b> Fehlende kommen dazu. Gibt es ein Training doppelt, bleibt die neuere Fassung.</p><p><b>Alles ersetzen:</b> Alles auf diesem Gerät wird durch die Datei ersetzt.</p>
    <div class="knopfe"><button value="dazu" class="voll">Zusammenführen</button><button value="ersetzen" class="gefahr">Alles ersetzen</button><button value="">Abbrechen</button></div>`);
  if (!v) return;
  if (v === 'ersetzen' && !await frage('Wirklich alles ersetzen?', `Die ${T.length} Trainings auf diesem Gerät werden gelöscht und durch ${d.trainings.length} aus der Datei ersetzt.`, 'Alles ersetzen', true)) return;
  let e, w, a = d.trainings;
  if (v === 'ersetzen') { e = {...d.einstellungen, letzteSicherung: E.letzteSicherung}; w = d.wochenziele; }
  else {
    a = a.filter(x => { const y = T.find(t => t.id === x.id); return !y || x.geaendert > (y.geaendert || 0); });
    e = {...E, sportarten: [...E.sportarten, ...d.einstellungen.sportarten.filter(s => !E.sportarten.some(x => x.id === s.id) && d.trainings.some(t => t.sport === s.id))]};
    w = {...d.wochenziele, ...W};
  }
  try { await schreibe((t, m) => { if (v === 'ersetzen') t.clear(); a.forEach(x => t.put(x)); m.put(e, 'einstellungen'); m.put(w, 'wochenziele'); }); await lade(); }
  catch (x) { return fehlerSpeichern(x); }
  loescheEntwurf(); setzeTheme(); zeige();
  toast(v === 'ersetzen' ? `${a.length} Trainings eingelesen` : `${a.length} Trainings übernommen`);
}

/* ---------- 12. Bedienung ---------- */
const fehlerSpeichern = e => { console.error(e); return meldung('Nicht gespeichert', 'Das Speichern hat nicht geklappt. Prüfe, ob am Handy genug Speicher frei ist, und versuche es noch einmal.'); };
function setzeTheme() {
  const r = document.documentElement;
  if (E.theme === 'auto') delete r.dataset.theme; else r.dataset.theme = E.theme;
  try { localStorage.setItem('tt-theme', E.theme); } catch (e) { /* egal */ }
  $('meta[name=theme-color]').content = dunkel() ? '#4d2539' : '#ffd1e3';
}
const formAktiv = () => /^#(neu|eintrag-|plan-)/.test(location.hash);
let hashAlt = null;
function zeige() {
  const h = location.hash || '#start', y = scrollY;
  if (h === '#neu') formular(); else if (h.startsWith('#eintrag-')) formular(h.slice(9)); else if (h.startsWith('#plan-')) planSeite(+h.slice(6) - 1);
  else ({'#verlauf': verlauf, '#auswertung': auswertung, '#einstellungen': einstellungen}[h] || start)();
  document.querySelectorAll('#nav a').forEach(a => a.getAttribute('href') === h ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  scrollTo(0, h === hashAlt ? y : 0); hashAlt = h;
}
function geh(h) { if ((location.hash || '#start') === h) zeige(); else location.hash = h; }
function neuZeichnen(fokus) { merkeEntwurf(); const y = scrollY; zeichneFormular(); scrollTo(0, y); if (fokus) { const e = $(fokus); e?.focus({preventScroll: true}); e?.scrollIntoView({block: 'center'}); } }
let sperre = false;
async function speichern() {
  if (sperre) return;
  let t; try { t = baue(); } catch (e) { $('#fehler').textContent = e.message; $('#fehler').scrollIntoView({block: 'center'}); return; }
  sperre = true;
  try {
    const war = F.id, r = neueRekorde(t);
    await schreibe(s => s.put(t));
    T = sortiere([...T.filter(x => x.id !== t.id), t]);
    loescheEntwurf(); geh(war ? '#verlauf' : '#start');
    toast(r.length ? 'Gespeichert. Neue Bestleistung! ' + r.join(', ') : 'Gespeichert', r.length ? 6000 : 3000);
    schutz = await navigator.storage?.persist?.() ?? null;
  } catch (e) { fehlerSpeichern(e); } finally { sperre = false; }
}
const AKTION = {
  update: () => navigator.serviceWorker.getRegistration().then(r => r?.waiting ? r.waiting.postMessage('jetzt') : location.reload()),
  install: async () => { const e = installEvent; installEvent = null; await e?.prompt(); zeige(); },
  'vorschlag-ja': async () => { const mo = montag(heute()), v = zielVorschlag(mo); if (v) await setzeZiel(mo, {min: v.min, n: v.n, ...(v.erholung ? {erholung: true} : {})}); },
  'vorschlag-nein': async () => { const mo = montag(heute()), b = basis(mo); await setzeZiel(mo, {min: b.min, n: b.n}); },
  sport: b => { F.sport = b.dataset.v; if (sport(F.sport).felder.includes('kraft') && !F.uebungen.length && !F.cardio.length && !T.some(t => t.sport === F.sport && (t.uebungen?.length || t.cardio?.length))) F.uebungen.push({name: '', saetze: [{wdh: '', kg: ''}]}); neuZeichnen(); },
  dauer: b => { F.std = String(Math.floor(b.dataset.v / 60)); F.min = String(b.dataset.v % 60); neuZeichnen(); },
  anstrengung: b => { const v = +b.dataset.v; F.anstrengung = F.anstrengung === v ? 0 : v; neuZeichnen(); },
  befinden: b => { const v = +b.dataset.v; F.befinden = F.befinden === v ? 0 : v; neuZeichnen(); },
  uebung: () => { F.uebungen.push({name: '', saetze: [{wdh: '', kg: ''}]}); neuZeichnen('#u-' + (F.uebungen.length - 1)); },
  'uebung-weg': b => { F.uebungen.splice(+b.dataset.i, 1); neuZeichnen(); },
  satz: b => { const u = F.uebungen[+b.dataset.i]; u.saetze.push({...(u.saetze.at(-1) || {wdh: '', kg: ''})}); neuZeichnen(); },
  'satz-weg': b => { F.uebungen[+b.dataset.i].saetze.splice(+b.dataset.j, 1); neuZeichnen(); },
  uebernehmen: b => { const u = F.uebungen[+b.dataset.i], v = kraftVorschlag(u.name, F.datum, F.id); if (v) u.saetze = zuText(v.neu); neuZeichnen(); },
  wiederholen: b => { const t = T.find(x => x.id === b.dataset.v); F.cardio = (t.cardio || []).map(c => cardioZuText(cardioVorschlag(c.name, F.datum, F.id)?.neu || c)); F.uebungen = (t.uebungen || []).map(u => ({name: u.name, saetze: zuText(kraftVorschlag(u.name, F.datum, F.id)?.neu || u.saetze)})); neuZeichnen(); },
  cardio: b => { const g = b.dataset.v; F.cardio.push({name: g, min: '', menge: '', einheit: einheitFuer(g)}); neuZeichnen(`#c-${F.cardio.length - 1}-${g ? 'min' : 'name'}`); },
  'cardio-weg': b => { F.cardio.splice(+b.dataset.i, 1); neuZeichnen(); },
  'cardio-uebernehmen': b => { const i = +b.dataset.i, v = cardioVorschlag(F.cardio[i].name, F.datum, F.id); if (v) F.cardio[i] = cardioZuText({...v.neu, name: F.cardio[i].name}); neuZeichnen(); },
  'plan-laden': b => { ladePlan(+b.dataset.v); neuZeichnen(); },
  'plan-start': b => { const i = +b.dataset.v; addEventListener('hashchange', () => { if (!F) return; if (F.wieder) { toast('Du hast noch einen offenen Entwurf.'); return; } F.sport = kraftSport().id; ladePlan(i); neuZeichnen(); }, {once: true}); location.hash = '#neu'; },
  'plan-weg': b => { P.uebungen.splice(+b.dataset.i, 1); const y = scrollY; zeichnePlan(); scrollTo(0, y); },
  'plan-neu': () => { P.uebungen.push({name: '', saetze: '3', von: '8', bis: '12', schritt: '2,5'}); zeichnePlan(); $(`#p-${P.uebungen.length - 1}-name`).focus(); },
  'plan-abbrechen': () => geh('#einstellungen'),
  'plan-speichern': async () => {
    let d; try { d = bauePlan(); } catch (e) { $('#fehler').textContent = e.message; $('#fehler').scrollIntoView({block: 'center'}); return; }
    const alt = E.plan; E.plan = E.plan.map((x, i) => i === P.nr ? d : x);
    try { await speichereMeta(); geh('#einstellungen'); toast('Plan gespeichert'); } catch (e) { E.plan = alt; fehlerSpeichern(e); }
  },
  speichern,
  abbrechen: () => { const war = F?.id; loescheEntwurf(); geh(war ? '#verlauf' : '#start'); },
  verwerfen: () => { loescheEntwurf(); zeige(); },
  loeschen: async () => {
    const t = T.find(x => x.id === F.id);
    if (!t || !await frage('Training löschen?', `${sport(t.sport).name} vom ${datum(t.datum)} (${dauer(t.dauer)} h) wird endgültig gelöscht.`, 'Löschen', true)) return;
    try { await schreibe(s => s.delete(t.id)); T = T.filter(x => x.id !== t.id); loescheEntwurf(); geh('#verlauf'); toast('Training gelöscht'); } catch (e) { fehlerSpeichern(e); }
  },
  ansicht: b => { S.verlauf = b.dataset.v; zeige(); }, mehr: () => { S.menge += 50; zeige(); },
  monat: b => { S.monat = zeitraum('monat', S.monat + '-01', +b.dataset.v).a.slice(0, 7); zeige(); }, tag: b => { S.tag = b.dataset.v; zeige(); },
  'neu-am': b => { loescheEntwurf(); location.hash = '#neu'; const d = b.dataset.v; addEventListener('hashchange', () => { F.datum = d; neuZeichnen(); }, {once: true}); },
  art: b => { S.art = b.dataset.v; S.bezug = null; zeige(); }, metrik: b => { S.metrik = b.dataset.v; zeige(); },
  blatt: b => { S.bezug = zeitraum(S.art, S.bezug, +b.dataset.v).a; zeige(); }, saeule: b => { S.bezug = b.dataset.v; zeige(); },
  theme: async b => { E.theme = b.dataset.v; setzeTheme(); try { await speichereMeta(); } catch (e) { fehlerSpeichern(e); } zeige(); },
  'ziel-speichern': async () => {
    let x; try { x = zielSpeichern(); } catch (e) { $('#fehler').textContent = e.message; return; }
    const alt = [E, W]; [E, W] = x;
    try { await speichereMeta(); toast('Gespeichert'); } catch (e) { [E, W] = alt; fehlerSpeichern(e); } zeige();
  },
  'sport-edit': b => sportBearbeiten(b.dataset.v), 'sport-neu': () => sportBearbeiten(),
  json: async () => { herunterladen(sicherung(), `Trainingstagebuch_${heute()}.json`, 'application/json'); await gesichert(); toast('Die Sicherung liegt im Ordner „Downloads“', 5000); },
  csv: () => { herunterladen(csv(), `Trainingstagebuch_${heute()}.csv`, 'text/csv;charset=utf-8'); toast('Die Tabelle liegt im Ordner „Downloads“', 5000); },
  teilen: async () => { try { await navigator.share({files: [teilDatei()], title: 'Sicherung Trainingstagebuch'}); await gesichert(); } catch (e) { if (e.name !== 'AbortError') meldung('Teilen nicht möglich', 'Bitte verwende „Sicherung speichern (JSON)“.'); } },
  import: () => $('#datei').click(),
  zu: () => $('#dlg').close('')
};
async function setzeZiel(mo, z) { const alt = W; W = {...W, [mo]: z}; try { await speichereMeta(); toast('Wochenziel gespeichert'); } catch (e) { W = alt; fehlerSpeichern(e); } zeige(); }

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const f = AKTION[b.dataset.a]; if (f) Promise.resolve(f(b)).catch(x => fehlerSpeichern(x));
});
document.addEventListener('input', e => {
  const d = e.target.dataset;
  if (d.p && P) { const [i, k] = d.p.split(','); if (k) P.uebungen[+i][k] = e.target.value; else P[i] = e.target.value; return; }
  if (!F || !(d.f || d.u || d.s || d.c)) return;
  if (d.f) F[d.f] = e.target.value;
  else if (d.c) { const [i, k] = d.c.split(','), c = F.cardio[+i]; c[k] = e.target.value; }
  else if (d.u) F.uebungen[+d.u].name = e.target.value;
  else { const [i, j, k] = d.s.split(','); F.uebungen[+i].saetze[+j][k] = e.target.value; }
  merkeEntwurf();
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'v-sport') { S.filter = t.value; S.menge = 50; zeige(); }
  else if (t.id === 'a-sport') { S.aSport = t.value; zeige(); }
  else if (t.id === 'datei') { const f = t.files[0]; t.value = ''; if (f) importiere(f); }
  // Erst nach dem Tippen neu zeichnen, damit ein gleichzeitiger Klick nicht verloren geht
  else if (t.dataset.u || t.dataset.f === 'datum' || t.dataset.c?.endsWith(',name')) setTimeout(() => { if (F && formAktiv()) { const c = t.dataset.c && F.cardio[parseInt(t.dataset.c)]; if (c && !c.menge) c.einheit = einheitFuer(c.name); const a = document.activeElement?.id; neuZeichnen(); if (a) $('#' + a)?.focus({preventScroll: true}); } }, 250);
});
addEventListener('hashchange', zeige);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { setzeTheme(); if (!formAktiv()) zeige(); });
document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'visible' && db && !formAktiv() && !$('#dlg').open && location.hash !== '#einstellungen') { await lade(); zeige(); } });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; if (db && ['', '#start'].includes(location.hash)) zeige(); });

(async () => {
  try { db = await oeffne(); await lade(); }
  catch (e) { console.error(e); app.innerHTML = '<h1>Speicher nicht verfügbar</h1><p>Der Browser erlaubt hier kein dauerhaftes Speichern. Bitte öffne die App in Chrome und nicht in einem Inkognito-Tab.</p>'; return; }
  setzeTheme();
  try { schutz = await navigator.storage?.persisted?.() ?? null; } catch (e) { /* unbekannt */ }
  zeige();
  if ('serviceWorker' in navigator) {
    const hatte = !!navigator.serviceWorker.controller; let neu = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hatte && !neu) { neu = true; location.reload(); } });
    try {
      const r = await navigator.serviceWorker.register('sw.js'), zeigeUpdate = () => { if (r.waiting && navigator.serviceWorker.controller) $('#update').hidden = false; };
      zeigeUpdate();
      r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', zeigeUpdate));
    } catch (e) { console.warn('Offline-Modus nicht verfügbar', e); }
  }
})();
