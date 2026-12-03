// Test dymny serwera MCP: uruchamia server.js przez stdio i woła narzędzia.
// Użycie: node test.js   (używa tymczasowego pliku danych, nie rusza Twoich danych)
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import http from "node:http";
import assert from "node:assert/strict";

const PORT = 38765; // port testowy, żeby nie kolidować z działającą instancją (3737)
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "samasz-mcp-")), "data.json");

const client = new Client({ name: "test", version: "1.0.0" });
await client.connect(new StdioClientTransport({
  command: process.execPath, args: [path.join(here, "server.js")], env: { ...process.env, SAMASZ_DATA: tmp, SAMASZ_PORT: String(PORT) },
}));

const call = async (name, args = {}) => {
  const r = await client.callTool({ name, arguments: args });
  const text = r.content[0].text;
  return { isError: !!r.isError, text, json: () => JSON.parse(text) };
};

const tools = (await client.listTools()).tools.map((t) => t.name);
assert.equal(tools.length, 14, `oczekiwano 14 narzędzi, jest ${tools.length}`);
console.log("narzędzia:", tools.join(", "));

const rank = (await call("get_ranking")).json();
assert.equal(rank.length, 8);
assert.equal(rank[0].position, 1);
console.log("ranking #1:", rank[0].name, rank[0].weightedScore);

assert.equal((await call("set_score", { competitor: "sipma", criterion: "jakość i trwałość", score: 5 })).isError, false);
assert.equal((await call("set_score", { competitor: "Sipma", criterion: "nie ma takiego", score: 5 })).isError, true);
assert.equal((await call("set_score", { competitor: "Sipma", criterion: "Cena / wartość", score: 9 })).isError, true, "ocena 9 powinna być odrzucona");

assert.equal((await call("add_criterion", { name: "Ekologia", weight: 2 })).isError, false);
assert.equal((await call("add_competitor", { name: "Test Sp. z o.o.", country: "PL", scores: { Ekologia: 5 } })).isError, false);
assert.equal((await call("add_competitor", { name: "test sp. z o.o." })).isError, true, "duplikat");
assert.equal((await call("get_competitor", { name: "Test Sp. z o.o." })).json().scores["Ekologia"], 5);

assert.equal((await call("remove_competitor", { name: "SaMASZ" })).isError, true, "nie wolno usunąć SaMASZ");
assert.equal((await call("remove_competitor", { name: "Test Sp. z o.o." })).isError, false);
assert.equal((await call("remove_criterion", { criterion: "Ekologia" })).isError, false);

const cmp = (await call("compare_with_samasz")).json();
assert.equal(cmp.length, 6);
console.log("największa strata:", cmp[0].criterion, cmp[0].difference);

await call("set_swot", { section: "threats", items: ["A", "B"] });
assert.deepEqual((await call("get_swot")).json().threats, ["A", "B"]);

// zapisany plik ma format zgodny z importem w aplikacji
const saved = JSON.parse(fs.readFileSync(tmp, "utf8"));
assert.ok(Array.isArray(saved.criteria) && Array.isArray(saved.competitors) && saved.swot);
assert.equal(saved.competitors.find((c) => c.name === "Sipma").scores.quality, 5);

// ---- serwer WWW: ten sam plik danych co MCP ----
const base = `http://localhost:${PORT}`;
const get = async (p) => (await fetch(base + p));
assert.equal((await get("/")).status, 200);
assert.match(await (await get("/app.js")).text(), /startSync/);
assert.equal((await get("/mcp/server.js")).status, 404, "nie wolno serwować plików spoza listy");
assert.equal((await get("/..%2f..%2fetc/passwd")).status, 404);

const apiData = await (await get("/api/data")).json();
assert.equal(apiData.competitors.find((c) => c.name === "Sipma").scores.quality, 5, "API widzi zmianę zrobioną przez MCP");

apiData.competitors.find((c) => c.name === "Krone").scores.price = 5;
const put = await fetch(base + "/api/data", { method: "PUT", headers: { "Content-Type": "application/json", Origin: base }, body: JSON.stringify(apiData) });
assert.equal(put.status, 200);
assert.equal((await call("get_competitor", { name: "Krone" })).json().scores["Cena / wartość"], 5, "MCP widzi zmianę zrobioną przez API");

const put2 = (h, body = JSON.stringify(apiData)) => fetch(base + "/api/data", { method: "PUT", headers: { "Content-Type": "application/json", ...h }, body });
assert.equal((await put2({})).status, 403, "PUT bez Origin odrzucony");
assert.equal((await put2({ Origin: "http://evil.example" })).status, 403, "PUT z obcym Origin odrzucony");
assert.equal((await put2({ Origin: base }, "{\"x\":1}")).status, 400, "zły kształt danych");
assert.equal((await put2({ Origin: base }, "nie json")).status, 400, "zły JSON");
const text = await fetch(base + "/api/data", { method: "PUT", headers: { "Content-Type": "text/plain", Origin: base }, body: "{}" });
assert.equal(text.status, 415);

const status = await new Promise((resolve, reject) => {
  http.get({ host: "127.0.0.1", port: PORT, path: "/api/data", headers: { Host: "evil.example" } }, (r) => { r.resume(); resolve(r.statusCode); }).on("error", reject);
});
assert.equal(status, 403, "obcy nagłówek Host odrzucony (DNS rebinding)");
// plik zapisany z BOM (Notatnik, PowerShell 5.1) musi się wczytać
fs.writeFileSync(tmp, "﻿" + fs.readFileSync(tmp, "utf8"));
assert.equal((await get("/api/data")).status, 200, "plik z BOM");
assert.equal((await call("get_ranking")).isError, false, "plik z BOM (MCP)");
console.log("serwer WWW OK");

await client.close();
fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
console.log("WSZYSTKIE TESTY OK");
