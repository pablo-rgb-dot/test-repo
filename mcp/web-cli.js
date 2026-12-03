// Samodzielne uruchomienie serwera WWW (bez MCP): npm run web
import { startWeb } from "./web.js";
const srv = await startWeb();
if (!srv) process.exit(1);
