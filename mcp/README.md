# Serwer MCP — analiza konkurencji SaMASZ

Pozwala rozmawiać z Claude o analizie konkurencji: pytać o ranking, zmieniać oceny i wagi, dodawać firmy, edytować SWOT. Serwer działa lokalnie (stdio), nic nie wysyła do sieci.

## Narzędzia (14)

| Narzędzie | Opis |
|---|---|
| `get_ranking` | ranking ważony wszystkich firm |
| `list_competitors`, `get_competitor` | oceny i szczegóły firm |
| `add_competitor`, `update_competitor`, `remove_competitor` | zarządzanie firmami (SaMASZ nie można usunąć) |
| `set_score` | ocena 1–5 firmy w kryterium |
| `list_criteria`, `add_criterion`, `set_criterion_weight`, `remove_criterion` | kryteria i wagi 0–10 |
| `compare_with_samasz` | różnica SaMASZ vs. średnia konkurencji w każdym kryterium |
| `get_swot`, `set_swot` | analiza SWOT |

## Instalacja

Wymagany Node.js 20+.

```powershell
cd mcp
npm install
npm test        # test przez protokół MCP, używa tymczasowych danych
```

## Podłączenie do Claude

Podaj **pełne ścieżki** do `node.exe` i `server.js` (poniżej przykłady zastępcze).

**Claude Desktop** — plik `%APPDATA%\Claude\claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "samasz-competitor": {
      "command": "C:\\sciezka\\do\\node.exe",
      "args": ["C:\\sciezka\\do\\test-repo\\mcp\\server.js"]
    }
  }
}
```

Po zapisaniu zrestartuj Claude Desktop.

**Claude Code:**

```powershell
claude mcp add samasz-competitor -- "C:\sciezka\do\node.exe" "C:\sciezka\do\test-repo\mcp\server.js"
```

Jeśli `node` jest w PATH (zwykła instalacja), wystarczy `"command": "node"`.

## Dane

Domyślnie serwer zapisuje dane w `%USERPROFILE%\samasz-competitor-analysis.json`. Inny plik ustawisz zmienną środowiskową `SAMASZ_DATA` (w Claude Desktop: klucz `"env": { "SAMASZ_DATA": "..." }` obok `args`).
Plik powstaje przy pierwszym uruchomieniu z danych startowych (`seed.json`).

**Aplikacja webowa i serwer MCP mają osobne dane.** Aplikacja trzyma je w przeglądarce, serwer w pliku. Plik ma ten sam format co eksport z aplikacji, więc:

- zmiany z Claude → w aplikacji: zakładka **Dane → Import JSON**, wskaż plik z `SAMASZ_DATA`;
- zmiany z aplikacji → do Claude: **Dane → Eksport JSON** i zapisz plik w miejscu `SAMASZ_DATA`.

> Oceny startowe są przykładowe i robocze, nie pochodzą z badania rynku.
