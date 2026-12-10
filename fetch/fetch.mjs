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
      url: `https://steamcommunity.com/games/${appid}/announcements/detail/${n.gid}`,
      appUrl: `steam://openurl/https://steamcommunity.com/games/${appid}/announcements/detail/${n.gid}`,
    };
  });
}

// ---- Nintendo: versiegeschiedenis op één support-pagina ("Ver. 1.9.0 (Released November 24, 2026)") ----
async function nintendo(game) {
  const { url } = game.source;
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 patch-radar/1.0' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const html = await r.text();
  const re = /Ver\.\s*(\d+(?:\.\d+)+)\s*\(Released\s+([A-Za-z]+ \d{1,2}, \d{4})\)/g;
  const heads = [...html.matchAll(re)];
  if (!heads.length) throw new Error('geen versies gevonden (pagina veranderd?)');
  const text = h => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#?\w+;/g, '').replace(/\s+/g, ' ').trim();
  const seen = new Set();
  return heads.filter(h => !seen.has(h[1]) && seen.add(h[1])).map((h, i, all) => {
    const body = text(html.slice(h.index + h[0].length, all[i + 1]?.index ?? h.index + 20000));
    const adds = (body.match(/\b(added|new|now available|introduc\w*)\b/gi) || []).length;
    const fixes = (body.match(/\bfixed\b/gi) || []).length;
    const major = adds >= 2 || (adds >= 1 && /\.0$/.test(h[1]));   // x.y.0 met iets toegevoegd = content
    const clean = body.replace(/^(?:Fixed Issues|General)\s*/i, '');
    const what = clean.match(/^(.{3,45}?) ha(?:ve|s) been added/i)?.[1] || clean.match(/^Added (.{3,40}?)(?: as | to |\.)/i)?.[1];
    return {
      id: `nin-${game.id}-${h[1]}`,
      date: new Date(h[2] + ' 12:00 UTC').toISOString(),
      title: `Versie ${h[1]}`,
      kind: major ? 'major' : 'minor',
      why: major ? `${adds}× toegevoegd/nieuw` : `${fixes}× opgelost`,
      summary: summarize(clean),
      url, ...(major && what ? { short: what[0].toUpperCase() + what.slice(1) } : {}),
    };
  });
}

const SOURCES = { steam, nintendo, todo: async () => [] };

// ---- Korte titel (onder hoesjes): spelnaam, ™ en ruis weg ----
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DATE_TAIL = new RegExp(`[\\s,:|–-]*(?:on\\s+)?(?:${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*\\d{4})?|\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}(?:\\s+\\d{4})?)\\s*$`, 'i');
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function shortTitle(title, name) {
  let s = title.replace(/[™®©]/g, '').replace(/\s+/g, ' ').trim();
  const v = s.match(/^(.+?):\s*\d+\.0\.0$/);           // "X: 8.0.0" → "X"
  if (v) return v[1];
  if (/^.+:\s*\d+\.\d+\.\d+$/.test(s)) return s;       // "X: 8.0.1" laten staan
  const n = reEsc(name).replace(/\\ /g, '\\s*');
  s = s.replace(new RegExp(`\\b(?:in|for|to)\\s+${n}(?:['’]s)?\\b`, 'gi'), '')
       .replace(new RegExp(`\\b${n}(?:['’]s)?\\b:?`, 'gi'), '')
       .replace(/\b(?:patch notes|update out now|out now|major update)\b/gi, '')
       .replace(DATE_TAIL, '')
       .replace(/^[\s:–\-x]+(?=\S)/i, m => /x\s/i.test(m) || /^[\s:–-]+$/.test(m) ? '' : m)
       .replace(/^(?:releases|presents|introduces|announces)\s+/i, '')
       .replace(/[\s!:,–-]+$/, '').replace(/\s+(?:arrives|is here|is live|launches|is)$/i, '').replace(/\s+/g, ' ').trim();
  return s.length >= 3 ? s[0].toUpperCase() + s.slice(1) : title.replace(/[™®©]/g, '').trim();
}

// ---- Dubbele posts samenvoegen (aankondiging + patch notes van dezelfde content-update) ----
const STOP = new Set('the a an and of in on for to with your this new now out update major patch notes all is are from at by'.split(' '));
const PATCHY = /\d+\.\d+\.\d+|patch notes|^series \d+ (?:update|patch)/i;
const words = (t, name) => new Set(t.toLowerCase().replace(/[™®©’']/g, '').split(/[^a-z0-9]+/)
  .filter(w => w.length > 2 && !STOP.has(w) && !name.toLowerCase().split(/\s+/).includes(w)));
function mergeDupes(list, name) {
  const out = [];
  for (const u of list) {                                   // list = nieuwste eerst
    const m = u.kind === 'major' && out.find(o => o.kind === 'major' && Math.abs(Date.parse(o.date) - Date.parse(u.date)) <= 2 * 864e5 && (() => {
      const a = PATCHY.test(o.title), b = PATCHY.test(u.title);
      if (a !== b) return true;                             // één patch notes + één aankondiging
      const wa = words(o.title, name); let n = 0;
      for (const w of words(u.title, name)) if (wa.has(w)) n++;
      return n >= 2;
    })());
    if (!m) { out.push({ ...u, short: u.short || shortTitle(u.title, name) }); continue; }
    // aankondiging = hoofdbericht; patch notes als extra link; korte titel liefst uit "X: 8.0.0"
    const [ann, pat] = PATCHY.test(m.title) && !PATCHY.test(u.title) ? [u, m] : [m, u];
    const v = [m, u].map(x => x.title.replace(/[™®©]/g, '').match(/^(.+?):\s*\d+\.0\.0$/)).find(Boolean);
    Object.assign(m, { ...ann, short: v ? v[1] : shortTitle(ann.title, name),
      also: [...(m.also || []), { title: pat.title, url: pat.url, date: pat.date }] });
  }
  return out;
}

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
    entry.updates = mergeDupes(entry.updates, g.name);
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
