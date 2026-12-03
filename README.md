# Analiza konkurencji SaMASZ

Prosta aplikacja webowa (HTML + CSS + JS, bez zależności i bez budowania) do analizy konkurencji firmy SaMASZ.

## Funkcje

- **Przegląd** – ranking ważony firm, wykres radarowy, przewaga/strata SaMASZ względem średniej konkurencji.
- **Konkurenci** – karty firm: kraj, segment, mocne/słabe strony, notatki; dodawanie i usuwanie.
- **Macierz ocen** – oceny 1–5 dla każdego kryterium, edytowalne wagi 0–10, własne kryteria.
- **SWOT** – edytowalna analiza SWOT dla SaMASZ.
- **Dane** – eksport JSON / CSV, import JSON, reset do danych startowych.

> Oceny startowe są **przykładowe i robocze** – nie pochodzą z żadnego badania rynku. Zweryfikuj je własnymi danymi.

## Uruchomienie

Otwórz `index.html` w przeglądarce albo wystaw katalog przez GitHub Pages (Settings → Pages → branch `main`, folder `/`).

Dane zapisują się lokalnie w `localStorage` przeglądarki. Uruchomiona przez serwer MCP lub `npm run web` (http://localhost:3737) aplikacja współdzieli dane z Claude.

## Identyfikacja wizualna

Kolory zgodne z Księgą Znaku SaMASZ 2019–2020: zielony `#498F39`, pomarańczowy `#EE7203`, grafit `#525355`.
Czcionka: Roboto Condensed (krój dodatkowy marki – krój główny RBN nie jest dostępny w sieci).
W aplikacji nie użyto logo SaMASZ.

## Serwer MCP (połączenie z Claude)

W katalogu [`mcp/`](mcp/) jest serwer MCP w Node.js, dzięki któremu Claude może czytać i zmieniać analizę (ranking, oceny, wagi, SWOT). Instrukcja: [mcp/README.md](mcp/README.md).
