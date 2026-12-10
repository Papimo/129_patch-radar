// Steam-spel toevoegen aan games.json: node fetch/add-game.mjs <Steam-link of nummer>
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'games.json');
const appid = Number((process.argv[2] || '').match(/(?:app\/)?(\d{3,})/)?.[1]);
if (!appid) { console.log('Geen Steam-nummer gevonden. Plak bv. https://store.steampowered.com/app/553850/...'); process.exit(1); }
const games = JSON.parse(readFileSync(file, 'utf8'));
if (games.some(g => g.source?.appid === appid)) { console.log('Dit spel staat er al in.'); process.exit(0); }
const r = await fetch(`https://store.steampowered.com/api/appdetails?appids=${appid}&filters=basic`).then(r => r.json());
const name = r?.[appid]?.data?.name;
if (!name) { console.log(`Steam kent nummer ${appid} niet.`); process.exit(1); }
const colors = ['#f2d230', '#ff4fa3', '#ff7a3d', '#41b8ff', '#7ee081', '#b48cff', '#ff5d5d', '#4fd1c5'];
games.push({ id: 's' + appid, name: name.replace(/[™®]/g, '').trim(), platform: 'Steam',
  color: colors[games.length % colors.length], source: { type: 'steam', appid } });
writeFileSync(file, '[\n' + games.map(g => '  ' + JSON.stringify(g)).join(',\n') + '\n]\n');
console.log(`Toegevoegd: ${name}`);
