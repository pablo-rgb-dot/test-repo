// Lokalny serwer WWW: serwuje aplikację i udostępnia API do tego samego pliku danych co MCP.
// Nasłuchuje wyłącznie na 127.0.0.1 (dostępny tylko z tego komputera).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { load, save, isValid, DATA_FILE } from "./store.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILES = { "/": "index.html", "/index.html": "index.html", "/app.js": "app.js", "/style.css": "style.css" };
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
const MAX_BODY = 1024 * 1024;

export function startWeb({ port = Number(process.env.SAMASZ_PORT) || 3737 } = {}) {
  const hosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`]);
  const origins = new Set([`http://localhost:${port}`, `http://127.0.0.1:${port}`]);

  const send = (res, code, body, type = "text/plain; charset=utf-8") => {
    res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    res.end(body);
  };

  const handler = (req, res) => {
    // Ochrona przed DNS rebinding i żądaniami z innych stron: tylko własny host i origin.
    if (!hosts.has(req.headers.host || "")) return send(res, 403, "Forbidden host");
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (url.pathname === "/api/data") {
      if (req.method === "GET") {
        try { return send(res, 200, JSON.stringify(load()), "application/json"); }
        catch (e) { return send(res, 500, "Błąd odczytu danych: " + e.message); }
      }
      if (req.method === "PUT") {
        if (!origins.has(req.headers.origin || "")) return send(res, 403, "Forbidden origin");
        if (!/^application\/json/i.test(req.headers["content-type"] || "")) return send(res, 415, "Wymagany application/json");
        let size = 0; const chunks = [];
        req.on("data", (c) => {
          size += c.length;
          if (size > MAX_BODY) { send(res, 413, "Za duże dane"); req.destroy(); } else chunks.push(c);
        });
        req.on("end", () => {
          if (size > MAX_BODY) return;
          try {
            const d = JSON.parse(Buffer.concat(chunks).toString("utf8"));
            if (!isValid(d)) return send(res, 400, "Nieprawidłowy format danych");
            save(d); return send(res, 200, "{\"ok\":true}", "application/json");
          } catch { return send(res, 400, "Nieprawidłowy JSON"); }
        });
        return;
      }
      return send(res, 405, "Method not allowed");
    }

    const name = FILES[url.pathname];
    if (req.method !== "GET" || !name) return send(res, 404, "Not found");
    try { return send(res, 200, fs.readFileSync(path.join(ROOT, name)), TYPES[path.extname(name)]); }
    catch { return send(res, 404, "Not found"); }
  };

  return new Promise((resolve) => {
    const srv = http.createServer(handler);
    srv.on("error", (e) => {
      console.error(e.code === "EADDRINUSE"
        ? `[web] port ${port} zajęty — aplikację serwuje już inna instancja`
        : `[web] błąd: ${e.message}`);
      resolve(null);
    });
    srv.listen(port, "127.0.0.1", () => {
      console.error(`[web] aplikacja: http://localhost:${port}  (dane: ${DATA_FILE})`);
      resolve(srv);
    });
  });
}
