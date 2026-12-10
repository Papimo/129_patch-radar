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
- (nog leeg)

## Status
- Opgezet 2026-12-10; nog geen code. Stijlrichting nog kiezen.

## Beslissingen
- Action + Pages i.p.v. lokaal script: werkt op pc én telefoon zonder iets te starten; file:// kan bronnen niet ophalen (CORS).
- Regels i.p.v. Claude-samenvatting: gratis, geen key.

## Valkuilen
- Pages op een privé-repo vereist GitHub Pro; anders data-repo privé + aparte publicatie, of keuze gebruiker.

## Volgende stappen
- Stijlrichting kiezen → fetchers (Steam eerst) → classificatie → pagina → Action.
