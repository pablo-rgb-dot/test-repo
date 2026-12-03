#!/usr/bin/env node
// Serwer MCP (stdio) dla aplikacji „Analiza konkurencji SaMASZ”.
// Dane trzymane są w pliku JSON w tym samym formacie, co eksport z aplikacji
// (zakładka Dane → Import JSON / Eksport JSON).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = process.env.SAMASZ_DATA || path.join(os.homedir(), "samasz-competitor-analysis.json");

/* ---------- dane ---------- */
function load() {
  if (!fs.existsSync(DATA_FILE)) {
    const seed = JSON.parse(fs.readFileSync(path.join(here, "seed.json"), "utf8"));
    save(seed);
    return seed;
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}
function save(d) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  const tmp = DATA_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(d, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}
const norm = (s) => String(s).trim().toLowerCase();
const weighted = (d, c) => {
  const tw = d.criteria.reduce((a, k) => a + Number(k.weight || 0), 0) || 1;
  return d.criteria.reduce((a, k) => a + Number(c.scores[k.id] || 0) * Number(k.weight || 0), 0) / tw;
};
const round = (x) => Math.round(x * 100) / 100;
const findC = (d, name) => d.competitors.find((c) => norm(c.name) === norm(name) || c.id === name);
const findK = (d, name) => d.criteria.find((k) => norm(k.name) === norm(name) || k.id === name);
const slug = (s) => norm(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "x";

const ok = (obj) => ({ content: [{ type: "text", text: typeof obj === "string" ? obj : JSON.stringify(obj, null, 2) }] });
const fail = (msg) => ({ isError: true, content: [{ type: "text", text: msg }] });
const summary = (d, c) => ({
  name: c.name, country: c.country, segment: c.segment, isSamasz: !!c.me, weightedScore: round(weighted(d, c)),
  scores: Object.fromEntries(d.criteria.map((k) => [k.name, Number(c.scores[k.id] || 0)])),
});

/* ---------- serwer ---------- */
const server = new McpServer({ name: "samasz-competitor-analysis", version: "1.0.0" });
const score = z.number().int().min(1).max(5);

server.registerTool("get_ranking", {
  title: "Ranking ważony",
  description: "Zwraca ranking firm (łącznie z SaMASZ) według średniej ważonej ocen, skala 1–5.",
  inputSchema: {},
}, async () => {
  const d = load();
  const r = [...d.competitors].sort((a, b) => weighted(d, b) - weighted(d, a))
    .map((c, i) => ({ position: i + 1, name: c.name, country: c.country, isSamasz: !!c.me, weightedScore: round(weighted(d, c)) }));
  return ok(r);
});

server.registerTool("list_competitors", {
  title: "Lista firm",
  description: "Zwraca wszystkie firmy z ocenami w każdym kryterium.",
  inputSchema: {},
}, async () => { const d = load(); return ok(d.competitors.map((c) => summary(d, c))); });

server.registerTool("get_competitor", {
  title: "Szczegóły firmy",
  description: "Zwraca pełne dane firmy: oceny, mocne i słabe strony, notatki.",
  inputSchema: { name: z.string().describe("Nazwa firmy, np. Krone") },
}, async ({ name }) => {
  const d = load(); const c = findC(d, name);
  if (!c) return fail(`Nie znaleziono firmy „${name}”.`);
  return ok({ ...summary(d, c), strengths: c.strengths, weaknesses: c.weaknesses, notes: c.notes });
});

server.registerTool("add_competitor", {
  title: "Dodaj konkurenta",
  description: "Dodaje nową firmę. Nieokreślone oceny domyślnie wynoszą 3.",
  inputSchema: {
    name: z.string().min(1), country: z.string().optional(), segment: z.string().optional(),
    scores: z.record(z.string(), score).optional().describe("Mapa: nazwa kryterium → ocena 1–5"),
  },
}, async ({ name, country, segment, scores }) => {
  const d = load();
  if (findC(d, name)) return fail(`Firma „${name}” już istnieje.`);
  const s = {};
  for (const k of d.criteria) s[k.id] = 3;
  for (const [kn, v] of Object.entries(scores || {})) {
    const k = findK(d, kn); if (!k) return fail(`Nieznane kryterium „${kn}”.`); s[k.id] = v;
  }
  let id = slug(name); while (d.competitors.some((c) => c.id === id)) id += "-2";
  d.competitors.push({ id, name, country: country || "", segment: segment || "", me: false, scores: s, strengths: "", weaknesses: "", notes: "" });
  save(d); return ok(`Dodano firmę „${name}”.`);
});

server.registerTool("update_competitor", {
  title: "Edytuj firmę",
  description: "Zmienia dane opisowe firmy (kraj, segment, mocne/słabe strony, notatki). Podaj tylko pola do zmiany.",
  inputSchema: {
    name: z.string(), country: z.string().optional(), segment: z.string().optional(),
    strengths: z.string().optional(), weaknesses: z.string().optional(), notes: z.string().optional(),
  },
}, async ({ name, ...f }) => {
  const d = load(); const c = findC(d, name);
  if (!c) return fail(`Nie znaleziono firmy „${name}”.`);
  for (const k of ["country", "segment", "strengths", "weaknesses", "notes"]) if (f[k] !== undefined) c[k] = f[k];
  save(d); return ok(`Zaktualizowano „${c.name}”.`);
});

server.registerTool("remove_competitor", {
  title: "Usuń konkurenta",
  description: "Usuwa firmę z analizy. Firmy SaMASZ nie można usunąć.",
  inputSchema: { name: z.string() },
}, async ({ name }) => {
  const d = load(); const c = findC(d, name);
  if (!c) return fail(`Nie znaleziono firmy „${name}”.`);
  if (c.me) return fail("Nie można usunąć firmy SaMASZ.");
  d.competitors = d.competitors.filter((x) => x !== c); save(d); return ok(`Usunięto „${c.name}”.`);
});

server.registerTool("set_score", {
  title: "Ustaw ocenę",
  description: "Ustawia ocenę (1–5, 5 = najlepiej) firmy w danym kryterium.",
  inputSchema: { competitor: z.string(), criterion: z.string(), score },
}, async ({ competitor, criterion, score: v }) => {
  const d = load(); const c = findC(d, competitor), k = findK(d, criterion);
  if (!c) return fail(`Nie znaleziono firmy „${competitor}”.`);
  if (!k) return fail(`Nie znaleziono kryterium „${criterion}”. Dostępne: ${d.criteria.map((x) => x.name).join(", ")}.`);
  c.scores[k.id] = v; save(d);
  return ok(`${c.name} / ${k.name} = ${v}. Wynik ważony: ${round(weighted(d, c))}.`);
});

server.registerTool("list_criteria", {
  title: "Kryteria",
  description: "Zwraca kryteria oceny wraz z wagami (0–10).",
  inputSchema: {},
}, async () => ok(load().criteria.map((k) => ({ name: k.name, weight: k.weight }))));

server.registerTool("add_criterion", {
  title: "Dodaj kryterium",
  description: "Dodaje kryterium oceny; wszystkie firmy dostają ocenę początkową 3.",
  inputSchema: { name: z.string().min(1), weight: z.number().int().min(0).max(10).default(3) },
}, async ({ name, weight }) => {
  const d = load();
  if (findK(d, name)) return fail(`Kryterium „${name}” już istnieje.`);
  let id = slug(name); while (d.criteria.some((k) => k.id === id)) id += "-2";
  d.criteria.push({ id, name, weight }); d.competitors.forEach((c) => (c.scores[id] = 3));
  save(d); return ok(`Dodano kryterium „${name}” (waga ${weight}).`);
});

server.registerTool("set_criterion_weight", {
  title: "Ustaw wagę kryterium",
  description: "Zmienia wagę (0–10) kryterium.",
  inputSchema: { criterion: z.string(), weight: z.number().int().min(0).max(10) },
}, async ({ criterion, weight }) => {
  const d = load(); const k = findK(d, criterion);
  if (!k) return fail(`Nie znaleziono kryterium „${criterion}”.`);
  k.weight = weight; save(d); return ok(`Waga „${k.name}” = ${weight}.`);
});

server.registerTool("remove_criterion", {
  title: "Usuń kryterium",
  description: "Usuwa kryterium oceny. Musi zostać co najmniej jedno.",
  inputSchema: { criterion: z.string() },
}, async ({ criterion }) => {
  const d = load(); const k = findK(d, criterion);
  if (!k) return fail(`Nie znaleziono kryterium „${criterion}”.`);
  if (d.criteria.length <= 1) return fail("Musi zostać co najmniej jedno kryterium.");
  d.criteria = d.criteria.filter((x) => x !== k); d.competitors.forEach((c) => delete c.scores[k.id]);
  save(d); return ok(`Usunięto kryterium „${k.name}”.`);
});

server.registerTool("compare_with_samasz", {
  title: "SaMASZ vs. konkurencja",
  description: "Dla każdego kryterium zwraca różnicę między oceną SaMASZ a średnią konkurencji (od największej straty).",
  inputSchema: {},
}, async () => {
  const d = load(); const me = d.competitors.find((c) => c.me);
  if (!me) return fail("Brak firmy SaMASZ w danych.");
  const others = d.competitors.filter((c) => !c.me);
  const r = d.criteria.map((k) => {
    const avg = others.reduce((a, c) => a + Number(c.scores[k.id] || 0), 0) / (others.length || 1);
    return { criterion: k.name, weight: k.weight, samasz: Number(me.scores[k.id] || 0), competitorsAverage: round(avg), difference: round(Number(me.scores[k.id] || 0) - avg) };
  }).sort((a, b) => a.difference - b.difference);
  return ok(r);
});

const swotKey = z.enum(["strengths", "weaknesses", "opportunities", "threats"]);
const swotMap = { strengths: "s", weaknesses: "w", opportunities: "o", threats: "t" };

server.registerTool("get_swot", {
  title: "SWOT",
  description: "Zwraca analizę SWOT SaMASZ.",
  inputSchema: {},
}, async () => {
  const d = load(); const out = {};
  for (const [k, c] of Object.entries(swotMap)) out[k] = (d.swot[c] || "").split("\n").map((x) => x.trim()).filter(Boolean);
  return ok(out);
});

server.registerTool("set_swot", {
  title: "Ustaw sekcję SWOT",
  description: "Zastępuje całą wybraną sekcję SWOT podaną listą pozycji.",
  inputSchema: { section: swotKey, items: z.array(z.string()) },
}, async ({ section, items }) => {
  const d = load(); d.swot[swotMap[section]] = items.map((x) => x.trim()).filter(Boolean).join("\n");
  save(d); return ok(`Zapisano sekcję „${section}” (${items.length} pozycji).`);
});

await server.connect(new StdioServerTransport());
console.error(`[samasz-competitor-mcp] gotowy, dane: ${DATA_FILE}`);
