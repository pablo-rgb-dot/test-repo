// Wspólny magazyn danych: ten sam plik JSON czyta i zapisuje serwer MCP oraz serwer WWW.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const DATA_FILE = process.env.SAMASZ_DATA || path.join(os.homedir(), "samasz-competitor-analysis.json");

export function save(d) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  const tmp = DATA_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(d, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}

export function load() {
  if (!fs.existsSync(DATA_FILE)) {
    const seed = JSON.parse(fs.readFileSync(path.join(here, "seed.json"), "utf8"));
    save(seed);
    return seed;
  }
  // Edytory Windows (Notatnik, PowerShell 5.1) dopisują BOM — pomijamy go.
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8").replace(/^﻿/, ""));
}

// Minimalna walidacja kształtu danych (to samo sprawdza import w aplikacji).
export function isValid(d) {
  return !!d && typeof d === "object" && Array.isArray(d.criteria) && Array.isArray(d.competitors)
    && !!d.swot && typeof d.swot === "object"
    && d.criteria.every((k) => k && typeof k.id === "string" && typeof k.name === "string")
    && d.competitors.every((c) => c && typeof c.id === "string" && typeof c.name === "string" && c.scores && typeof c.scores === "object");
}
