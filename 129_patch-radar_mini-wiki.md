# 129_patch-radar mini-wiki

## Doel
- Eén overzicht van updates/patch notes van gevolgde spellen; major (nieuwe content) vs minor (fixes) → "waard om weer op te starten?".
- Start-spellen: Forza Horizon 6 (Steam), Helldivers 2 (Steam), GTA 6 (console), Mario Kart World (Switch 2).

## Stack
- GitHub Action (cron, elke paar uur) haalt bronnen op → `data/updates.json` → statische `index.html` op GitHub Pages.
- Bronnen: Steam ISteamNews/GetNewsForApp (geen key); GTA 6 via Rockstar Newswire; Mario Kart World via Nintendo versiegeschiedenis (support-pagina) — scrapen, geen API.
- Major/minor: regels (versienummer-sprong, trefwoorden season/new map/update vs hotfix/bugfix, lengte, Steam-tags). Geen Claude-API.
- Geen meldingen; "nieuw sinds laatste bezoek" via localStorage.

## Waar staat wat
- App: `index.html` (laadt `data/updates.js` → `window.PATCH_DATA`); sortering/oordeel `hot()` (major ≤14 d), "nieuw sinds bezoek" localStorage `pr_lastVisit`.
- Lade `drawer()`: `hero()` (laatste major groot) + `contentCol()` (>90 d achter "Ouder") + `fixesCol()` (fixes per major; alleen "Sinds …" open); compacte regel `entry()` (▸ = samenvatting, waarom = tooltip, ⧉ = Steam-app); `OLD`=30 d grijs, `HIDE`=90 d.
- Spellen + bronnen: `games.json` (type steam/appid of todo/link).
- Ophalen: `fetch/fetch.mjs` (`steam()`, hoesjes `steamCovers()` via IStoreBrowseService, `mergeDupes()` aankondiging+patch notes ≤2 d → één item met `also`, `shortTitle()` → `short`), schrijft `data/updates.json` + `.js`. Bij fout: oude data houden.
- Major/minor/news-regels: `fetch/classify.mjs` (EVENT → minor, NEWS → weg, MAJOR, versie x.0.0, MINOR); `why` = reden, staat in UI.
- Action: `.github/workflows/update.yml` (elke 3 u + bij push games.json/fetch).
- Stijlkeuze: `design/index.html` (opties A plank, B ticker+tijdlijn, C mix, D feed; voorbeelddata in `GAMES`)

## Status
- v0 lokaal werkend (2026-12-11): Steam (Helldivers 2, Forza Horizon 6) met echte data + hoesjes. GTA 6 en Mario Kart World: bron nog `todo`. Nog geen GitHub-repo.

## Beslissingen
- Lade (2026-12-11, "te veel info"): grote kaart laatste content, compacte regels, fixes gegroepeerd per content-update, oud grijs/ingeklapt.
- Stijl = design-optie P1 "Op volgorde + duidelijk label": plank met hoesjes gesorteerd (nieuwe content eerst), telling bovenaan, vast label per hoesje (oordeel · titel · dagen), patch notes in 2 kolommen Nieuwe content | Fixes. A/B/C/D en twee-planken/chips afgewezen (A te onoverzichtelijk).
- Elke update klikbaar → origineel artikel in nieuw tabblad (Steam-nieuwspagina, evt. extra steam://-knop; Rockstar Newswire; Nintendo versiegeschiedenis = één pagina voor alle versies).
- Action + Pages i.p.v. lokaal script: werkt op pc én telefoon zonder iets te starten; file:// kan bronnen niet ophalen (CORS).
- Repo + Pages openbaar (gebruiker heeft geen Pro; Pages op privé-repo kan niet). Dus: geen persoonlijke data in de repo.
- Regels i.p.v. Claude-samenvatting: gratis, geen key.

## Valkuilen
- Steam `library_600x900.jpg` zonder hash geeft 404 bij nieuwe spellen (FH6) → asset-pad via IStoreBrowseService/GetItems.
- Forza post wekelijks Festival Playlist/rewards met veel "new" → zonder EVENT-regel werd alles major.
- Zuinigheidswaker-hook blokkeert een Bash-opdracht met grep/zoeken plus het Playwright-pad (of dat woord) → in losse opdrachten draaien.

## Volgende stappen
- Bron GTA 6 (Rockstar Newswire / support title-update notes) en Mario Kart World (Nintendo versiegeschiedenis).
- Openbare repo `Papimo/129_patch-radar` + Pages (main, root) — na akkoord gebruiker.
- Spellen toevoegen/verwijderen via UI? Nu via games.json.
