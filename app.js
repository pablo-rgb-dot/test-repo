"use strict";

const KEY = "samasz-competitor-analysis-v1";
const COLORS = ["#ee7203", "#2b6cb0", "#8e44ad", "#c0392b", "#16a085", "#7f8c8d", "#d4a017", "#34495e", "#e84393", "#2c3e50"];

/* Dane startowe — oceny 1-5 są PRZYKŁADOWE (robocze). Zweryfikuj je własnymi danymi. */
function seed() {
  return {
    criteria: [
      { id: "price", name: "Cena / wartość", weight: 3 },
      { id: "quality", name: "Jakość i trwałość", weight: 5 },
      { id: "dealers", name: "Sieć dealerska i serwis", weight: 4 },
      { id: "innov", name: "Innowacyjność", weight: 3 },
      { id: "range", name: "Szerokość oferty", weight: 3 },
      { id: "brand", name: "Rozpoznawalność marki", weight: 2 },
    ],
    competitors: [
      mk("samasz", "SaMASZ", "Polska", "Kosiarki, technika komunalna i zimowa", true, [4, 4, 4, 4, 4, 3],
        "Polski producent z Zabłudowa; mocna pozycja w kosiarkach i technice komunalnej/zimowej."),
      mk("pottinger", "Pöttinger", "Austria", "Maszyny do zielonki", false, [2, 5, 5, 5, 4, 5], ""),
      mk("krone", "Krone", "Niemcy", "Maszyny do zielonki i zbiorów", false, [2, 5, 5, 5, 5, 5], ""),
      mk("kuhn", "Kuhn", "Francja", "Maszyny rolnicze, zielonka", false, [3, 4, 5, 4, 5, 5], ""),
      mk("fella", "Fella", "Niemcy", "Kosiarki i maszyny do zielonki", false, [3, 4, 4, 4, 3, 4], ""),
      mk("sipma", "Sipma", "Polska", "Maszyny rolnicze", false, [4, 3, 3, 3, 4, 3], ""),
      mk("pronar", "Pronar", "Polska", "Przyczepy, maszyny rolnicze i komunalne", false, [4, 3, 4, 3, 5, 4], ""),
      mk("metalfach", "Metal-Fach", "Polska", "Maszyny rolnicze i komunalne", false, [4, 3, 3, 3, 4, 3], ""),
    ],
    swot: {
      s: "Elastyczność produkcji\nSpecjalizacja w kosiarkach\nSzeroka oferta: rolnictwo + komunalna + zimowa",
      w: "Mniejsza skala niż globalni gracze\nNiższa rozpoznawalność poza Europą Środkową",
      o: "Rosnący rynek techniki komunalnej\nEksport na nowe rynki\nElektryfikacja i automatyzacja maszyn",
      t: "Presja cenowa producentów azjatyckich\nKonsolidacja dużych graczy\nWahania koniunktury w rolnictwie",
    },
  };
}
function mk(id, name, country, segment, me, scores, notes) {
  const ids = ["price", "quality", "dealers", "innov", "range", "brand"];
  const s = {}; ids.forEach((k, i) => (s[k] = scores[i]));
  return { id, name, country, segment, me, scores: s, strengths: "", weaknesses: "", notes };
}

let state = load();
let tab = "overview";
let hidden = new Set();

function load() {
  try { const r = localStorage.getItem(KEY); if (r) return JSON.parse(r); } catch (e) {}
  return seed();
}
/* ---------- zapis i synchronizacja ----------
   Otwarta z dysku lub z GitHub Pages aplikacja trzyma dane w przeglądarce (localStorage).
   Uruchomiona przez serwer MCP / `npm run web` (http://localhost:3737) dodatkowo
   czyta i zapisuje wspólny plik danych, więc zmiany z Claude widać tu automatycznie. */
let serverMode = false, dirty = false, saveTimer = null;
const isLocalHost = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

function setStatus(mode) {
  const el = document.getElementById("mode"); if (!el) return;
  const t = { server: "● Połączono z plikiem danych (współdzielony z Claude)", local: "Dane lokalne w przeglądarce", error: "⚠ Brak połączenia z serwerem — zapis tylko w przeglądarce" }[mode];
  el.textContent = t; el.className = "mode " + mode;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  if (!serverMode) return;
  dirty = true; clearTimeout(saveTimer); saveTimer = setTimeout(push, 300);
}
async function push() {
  try {
    const r = await fetch("/api/data", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(state) });
    if (!r.ok) throw new Error(r.status);
    dirty = false; setStatus("server");
  } catch (e) { setStatus("error"); }
}
const editing = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && !a.hasAttribute("data-vis"); };
async function pull() {
  if (!isLocalHost || dirty) return;
  try {
    const r = await fetch("/api/data", { cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    serverMode = true; setStatus("server");
    if (JSON.stringify(d) !== JSON.stringify(state) && !editing()) {
      state = d; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} render();
    }
  } catch (e) { setStatus(serverMode ? "error" : "local"); }
}
function startSync() {
  setStatus("local");
  if (!isLocalHost) return;
  pull(); setInterval(pull, 4000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pull(); });
}
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (sel, root = document) => root.querySelector(sel);

function weighted(c) {
  const tw = state.criteria.reduce((a, k) => a + Number(k.weight || 0), 0) || 1;
  const sum = state.criteria.reduce((a, k) => a + Number(c.scores[k.id] || 0) * Number(k.weight || 0), 0);
  return sum / tw; // skala 1-5
}
const colorOf = (c) => (c.me ? "#498f39" : COLORS[state.competitors.filter((x) => !x.me).indexOf(c) % COLORS.length]);

/* ---------- widoki ---------- */
function render() {
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  const v = $("#view");
  v.innerHTML = { overview, competitors, matrix, swot, data }[tab]();
  bind[tab] && bind[tab](v);
}

function overview() {
  const ranked = [...state.competitors].sort((a, b) => weighted(b) - weighted(a));
  const me = state.competitors.find((c) => c.me);
  const rows = ranked.map((c, i) => `
    <li class="${c.me ? "me" : ""}">
      <span class="pos">${i + 1}.</span>
      <div><span class="nm">${esc(c.name)}</span> <span class="muted">${esc(c.country)}</span>
        <div class="bar"><i style="width:${(weighted(c) / 5) * 100}%"></i></div></div>
      <span class="score">${weighted(c).toFixed(2)}</span>
    </li>`).join("");

  let gaps = "";
  if (me) {
    const others = state.competitors.filter((c) => !c.me);
    const g = state.criteria.map((k) => {
      const avg = others.reduce((a, c) => a + Number(c.scores[k.id] || 0), 0) / (others.length || 1);
      return { name: k.name, diff: Number(me.scores[k.id] || 0) - avg };
    }).sort((a, b) => a.diff - b.diff);
    gaps = `<h3>Pozycja SaMASZ vs. średnia konkurencji</h3><ul class="rank">` + g.map((x) =>
      `<li><span></span><span>${esc(x.name)}</span><span class="score" style="color:${x.diff < 0 ? "#b3261e" : "var(--green)"}">${x.diff > 0 ? "+" : ""}${x.diff.toFixed(2)}</span></li>`).join("") + `</ul>`;
  }

  return `
  <div class="grid g2">
    <section class="card"><h2>Ranking ważony</h2>
      <p class="muted">Średnia ocen z wagami kryteriów (skala 1–5). Wagi zmienisz w zakładce „Macierz ocen”.</p>
      <ol class="rank">${rows}</ol></section>
    <section class="card"><h2>Profil porównawczy</h2>${radar()}</section>
    <section class="card" style="grid-column:1/-1">${gaps}</section>
  </div>`;
}

function radar() {
  const K = state.criteria, n = K.length;
  if (n < 3) return `<p class="muted">Dodaj co najmniej 3 kryteria, aby zobaczyć wykres.</p>`;
  const cx = 230, cy = 215, R = 150;
  const pt = (i, v) => { const a = (-Math.PI / 2) + (2 * Math.PI * i) / n; return [cx + Math.cos(a) * R * (v / 5), cy + Math.sin(a) * R * (v / 5)]; };
  let g = "";
  for (let l = 1; l <= 5; l++) g += `<polygon points="${K.map((_, i) => pt(i, l).join(",")).join(" ")}" fill="none" stroke="currentColor" stroke-opacity=".18"/>`;
  K.forEach((k, i) => {
    const [x, y] = pt(i, 5.55);
    const anchor = Math.abs(x - cx) < 8 ? "middle" : x > cx ? "start" : "end";
    g += `<line x1="${cx}" y1="${cy}" x2="${pt(i, 5)[0]}" y2="${pt(i, 5)[1]}" stroke="currentColor" stroke-opacity=".18"/>
          <text x="${x}" y="${y}" font-size="12" text-anchor="${anchor}" fill="currentColor">${esc(k.name)}</text>`;
  });
  const shown = state.competitors.filter((c) => !hidden.has(c.id));
  shown.forEach((c) => {
    const col = colorOf(c);
    g += `<polygon points="${K.map((k, i) => pt(i, Number(c.scores[k.id] || 0)).join(",")).join(" ")}" fill="${col}" fill-opacity="${c.me ? .28 : .08}" stroke="${col}" stroke-width="${c.me ? 3 : 1.5}"/>`;
  });
  const legend = state.competitors.map((c) => `<label><input type="checkbox" data-vis="${esc(c.id)}" ${hidden.has(c.id) ? "" : "checked"} style="width:auto"><span class="sw" style="background:${colorOf(c)}"></span>${esc(c.name)}</label>`).join("");
  return `<svg class="radar" viewBox="0 0 460 430" role="img" aria-label="Wykres radarowy porównania firm">${g}</svg><div class="legend">${legend}</div>`;
}

function competitors() {
  const cards = state.competitors.map((c, i) => `
    <article class="card cc" data-i="${i}">
      <h3><span>${esc(c.name)} ${c.me ? '<span class="tag o">my</span>' : ""}</span>
        ${c.me ? "" : `<button class="btn danger" data-del="${i}" title="Usuń">Usuń</button>`}</h3>
      <div class="row2">
        <label class="f">Nazwa<input data-f="name" value="${esc(c.name)}"></label>
        <label class="f">Kraj<input data-f="country" value="${esc(c.country)}"></label>
      </div>
      <label class="f">Segment / oferta<input data-f="segment" value="${esc(c.segment)}"></label>
      <label class="f">Mocne strony<textarea data-f="strengths">${esc(c.strengths)}</textarea></label>
      <label class="f">Słabe strony<textarea data-f="weaknesses">${esc(c.weaknesses)}</textarea></label>
      <label class="f">Notatki<textarea data-f="notes">${esc(c.notes)}</textarea></label>
    </article>`).join("");
  return `<h2>Konkurenci</h2>
    <div class="toolbar"><button class="btn" id="addc">+ Dodaj konkurenta</button></div>
    <div class="grid g2">${cards}</div>`;
}

function matrix() {
  const head = state.criteria.map((k, i) => `<th>${esc(k.name)}${state.criteria.length > 1 ? ` <button class="btn danger" data-delk="${i}" style="padding:0 6px">×</button>` : ""}</th>`).join("");
  const weights = state.criteria.map((k, i) => `<td><input type="number" min="0" max="10" step="1" data-w="${i}" value="${k.weight}"></td>`).join("");
  const body = state.competitors.map((c, ci) => `<tr class="${c.me ? "me" : ""}"><td class="l">${esc(c.name)}</td>` +
    state.criteria.map((k) => { const v = Number(c.scores[k.id] || 0); return `<td class="heat${Math.round(v) || 1}"><input type="number" min="1" max="5" step="1" data-s="${ci}|${k.id}" value="${v}"></td>`; }).join("") +
    `<td><b>${weighted(c).toFixed(2)}</b></td></tr>`).join("");
  return `<h2>Macierz ocen</h2>
    <p class="muted">Oceń każdą firmę w skali 1–5 (5 = najlepiej). Waga 0–10 określa, jak ważne jest kryterium.</p>
    <div class="toolbar"><input id="newk" placeholder="Nowe kryterium…" style="max-width:260px"><button class="btn" id="addk">+ Dodaj kryterium</button></div>
    <div class="tw"><table>
      <thead><tr><th class="l">Firma</th>${head}<th>Wynik</th></tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr><td class="l">Waga kryterium</td>${weights}<td></td></tr></tfoot>
    </table></div>`;
}

function swot() {
  const q = [["s", "Mocne strony", ""], ["w", "Słabe strony", "w"], ["o", "Szanse", "o"], ["t", "Zagrożenia", "t"]];
  return `<h2>Analiza SWOT — SaMASZ</h2><p class="muted">Jedna pozycja w linii.</p>
    <div class="grid swot">${q.map(([k, t, cl]) => `<section class="card ${cl}"><h3>${t}</h3><textarea data-swot="${k}" style="min-height:140px">${esc(state.swot[k])}</textarea></section>`).join("")}</div>`;
}

function data() {
  return `<h2>Dane</h2>
    <div class="card"><div class="toolbar">
      <button class="btn" id="exj">Eksport JSON</button>
      <button class="btn alt" id="exc">Eksport CSV (macierz)</button>
      <label class="btn alt">Import JSON<input type="file" id="imp" accept="application/json" hidden></label>
      <button class="btn danger" id="reset">Przywróć dane startowe</button>
    </div>
    <p class="muted">${serverMode
      ? "Dane są zapisywane w pliku współdzielonym z serwerem MCP (Claude) i widoczne tutaj po kilku sekundach od zmiany. Eksport JSON służy do kopii zapasowej."
      : "Dane są przechowywane wyłącznie w tej przeglądarce (localStorage). Aby współdzielić je z Claude, uruchom aplikację przez serwer MCP lub <code>npm run web</code> (http://localhost:3737). Eksportuj JSON, aby zrobić kopię lub przenieść dane."}</p></div>`;
}

/* ---------- obsługa zdarzeń ---------- */
const bind = {
  overview(v) {
    v.querySelectorAll("[data-vis]").forEach((cb) => cb.addEventListener("change", () => {
      cb.checked ? hidden.delete(cb.dataset.vis) : hidden.add(cb.dataset.vis); render();
    }));
  },
  competitors(v) {
    $("#addc", v).onclick = () => {
      const s = {}; state.criteria.forEach((k) => (s[k.id] = 3));
      state.competitors.push({ id: "c" + Date.now(), name: "Nowa firma", country: "", segment: "", me: false, scores: s, strengths: "", weaknesses: "", notes: "" });
      save(); render();
    };
    v.querySelectorAll("[data-del]").forEach((b) => b.onclick = () => {
      const c = state.competitors[b.dataset.del];
      if (confirm(`Usunąć „${c.name}”?`)) { state.competitors.splice(b.dataset.del, 1); save(); render(); }
    });
    v.querySelectorAll(".cc [data-f]").forEach((el) => el.addEventListener("input", () => {
      state.competitors[el.closest(".cc").dataset.i][el.dataset.f] = el.value; save();
    }));
  },
  matrix(v) {
    v.querySelectorAll("[data-s]").forEach((el) => el.addEventListener("change", () => {
      const [ci, kid] = el.dataset.s.split("|");
      state.competitors[ci].scores[kid] = Math.min(5, Math.max(1, Number(el.value) || 1)); save(); render();
    }));
    v.querySelectorAll("[data-w]").forEach((el) => el.addEventListener("change", () => {
      state.criteria[el.dataset.w].weight = Math.min(10, Math.max(0, Number(el.value) || 0)); save(); render();
    }));
    v.querySelectorAll("[data-delk]").forEach((b) => b.onclick = () => {
      const k = state.criteria[b.dataset.delk];
      if (confirm(`Usunąć kryterium „${k.name}”?`)) { state.criteria.splice(b.dataset.delk, 1); save(); render(); }
    });
    $("#addk", v).onclick = () => {
      const name = $("#newk", v).value.trim(); if (!name) return;
      const id = "k" + Date.now(); state.criteria.push({ id, name, weight: 3 });
      state.competitors.forEach((c) => (c.scores[id] = 3)); save(); render();
    };
  },
  swot(v) {
    v.querySelectorAll("[data-swot]").forEach((el) => el.addEventListener("input", () => { state.swot[el.dataset.swot] = el.value; save(); }));
  },
  data(v) {
    const dl = (name, text, type) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); URL.revokeObjectURL(a.href); };
    $("#exj", v).onclick = () => dl("analiza-konkurencji.json", JSON.stringify(state, null, 2), "application/json");
    $("#exc", v).onclick = () => {
      const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
      const rows = [["Firma", "Kraj", ...state.criteria.map((k) => k.name), "Wynik ważony"].map(q).join(";")];
      state.competitors.forEach((c) => rows.push([c.name, c.country, ...state.criteria.map((k) => c.scores[k.id] ?? ""), weighted(c).toFixed(2)].map(q).join(";")));
      dl("macierz-ocen.csv", "﻿" + rows.join("\r\n"), "text/csv;charset=utf-8");
    };
    $("#imp", v).onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      f.text().then((t) => {
        const d = JSON.parse(t);
        if (!Array.isArray(d.criteria) || !Array.isArray(d.competitors) || !d.swot) throw new Error("bad");
        state = d; save(); render();
      }).catch(() => alert("Nieprawidłowy plik JSON."));
    };
    $("#reset", v).onclick = () => { if (confirm("Przywrócić dane startowe? Twoje zmiany zostaną utracone.")) { state = seed(); hidden.clear(); save(); render(); } };
  },
};

$("#tabs").addEventListener("click", (e) => { const b = e.target.closest("button[data-tab]"); if (b) { tab = b.dataset.tab; render(); } });
setTimeout(startSync, 0);
render();
