// Haalt updates op voor alle spellen in games.json en schrijft data/updates.json + data/updates.js.
// Draaien: node fetch/fetch.mjs   (Node 18+, geen pakketten nodig)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classify, summarize } from './classify.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_AGE_DAYS = 365;

async function getJSON(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'patch-radar/1.0' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

// ---- Steam ----
async function steam(game) {
  const { appid } = game.source;
  const url = `https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${appid}&count=40&maxlength=0&feeds=steam_community_announcements&format=json`;
  const items = (await getJSON(url)).appnews?.newsitems || [];
  return items.map(n => {
    const c = classify(n.title, n.contents, n.tags || []);
    return {
      id: `steam-${n.gid}`,
      date: new Date(n.date * 1000).toISOString(),
      title: n.title.trim(),
      kind: c.kind,          // major | minor | news
      why: c.why,
      summary: summarize(n.contents),
      url: `https://store.steampowered.com/news/app/${appid}/view/${n.gid}`,
      appUrl: `steam://openurl/https://store.steampowered.com/news/app/${appid}/view/${n.gid}`,
    };
  });
}

const SOURCES = { steam, todo: async () => [] };

// Staande hoesjes (library_capsule) via Steam's store-API; nieuwe spellen hebben een hash in het pad.
async function steamCovers(appids) {
  if (!appids.length) return {};
  const input = { ids: appids.map(appid => ({ appid })), context: { language: 'english', country_code: 'NL' }, data_request: { include_assets: true } };
  try {
    const r = await getJSON('https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=' + encodeURIComponent(JSON.stringify(input)));
    const out = {};
    for (const it of r.response?.store_items || []) {
      const a = it.assets; const f = a?.library_capsule_2x || a?.library_capsule;
      if (f && a.asset_url_format) out[it.appid] = 'https://shared.akamai.steamstatic.com/store_item_assets/' + a.asset_url_format.replace('${FILENAME}', f);
    }
    return out;
  } catch (e) { console.log('hoesjes niet opgehaald:', e.message); return {}; }
}

const games = JSON.parse(await readFile(join(ROOT, 'games.json'), 'utf8'));
const covers = await steamCovers(games.filter(g => g.source.type === 'steam').map(g => g.source.appid));
const cover = g => (g.source.type === 'steam' && covers[g.source.appid]) || g.cover || '';
let old = {};
try { old = JSON.parse(await readFile(join(ROOT, 'data/updates.json'), 'utf8')); } catch {}

const out = { generated: new Date().toISOString(), games: [] };
for (const g of games) {
  const entry = { id: g.id, name: g.name, platform: g.platform, color: g.color, cover: cover(g),
    source: g.source.type, link: g.source.link || '', updates: [], error: '' };
  try {
    const cutoff = Date.now() - MAX_AGE_DAYS * 864e5;
    entry.updates = (await SOURCES[g.source.type](g))
      .filter(u => u.kind !== 'news' && Date.parse(u.date) >= cutoff)
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch (e) {
    entry.error = String(e.message || e);
    // bij een storing de vorige gegevens houden
    entry.updates = old.games?.find(o => o.id === g.id)?.updates || [];
  }
  console.log(`${g.name}: ${entry.updates.length} updates${entry.error ? ' (fout: ' + entry.error + ')' : ''}`);
  out.games.push(entry);
}

await mkdir(join(ROOT, 'data'), { recursive: true });
const json = JSON.stringify(out, null, 1);
await writeFile(join(ROOT, 'data/updates.json'), json);
// .js-variant zodat index.html ook via dubbelklik (file://) werkt
await writeFile(join(ROOT, 'data/updates.js'), `window.PATCH_DATA = ${json};\n`);
