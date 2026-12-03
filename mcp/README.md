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

## Dane i aplikacja w przeglądarce

Serwer zapisuje dane w `%USERPROFILE%\samasz-competitor-analysis.json` (inny plik: zmienna `SAMASZ_DATA`). Plik powstaje przy pierwszym uruchomieniu z `seed.json` i ma ten sam format co eksport z aplikacji.

Razem z serwerem MCP startuje **lokalny serwer WWW**, który serwuje aplikację i ten sam plik danych:

- adres: **http://localhost:3737** (inny port: `SAMASZ_PORT`; wyłączenie: `SAMASZ_WEB=0`),
- zmiana zrobiona przez Claude pojawia się w aplikacji w ciągu kilku sekund, a zmiana w aplikacji trafia do pliku, który widzi Claude,
- u góry strony widać status: „Połączono z plikiem danych”.

Serwer WWW działa, dopóki działa serwer MCP (czyli Claude Desktop). Bez Claude uruchom go samodzielnie: `npm run web`.

Bezpieczeństwo: nasłuchuje tylko na `127.0.0.1`, odrzuca obce nagłówki `Host` i `Origin` (ochrona przed atakami z innych stron), serwuje wyłącznie `index.html`, `app.js` i `style.css`.

Aplikacja otwarta bezpośrednio z dysku lub z GitHub Pages dalej działa, ale trzyma dane tylko w przeglądarce (Dane → Import/Eksport JSON).

> Oceny startowe są przykładowe i robocze, nie pochodzą z badania rynku.
