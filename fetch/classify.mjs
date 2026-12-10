// Regels: is een update nieuwe content (major), alleen fixes (minor) of geen update (news)?

const MAJOR = [
  /\bmajor update\b/i, /\bcontent update\b/i, /\bfree update\b/i, /\bexpansion\b/i, /\bdlc\b/i,
  /\bseason\s+\d+/i, /\bnew season\b/i, /\ball-new\b/i, /\bseries\s*\d+/i, /\bwarbond\b/i, /\bchapter\b/i,
  /\bnew\b.{0,30}\b(types?|maps?|modes?|missions?|tracks?|cars?|weapons?|planets?|biomes?|enemies)\b/i,
  /\bnew (maps?|modes?|missions?|tracks?|cars?|vehicles?|weapons?|characters?|planets?|biomes?|enemies|faction|area|region|story)\b/i,
  /\b(out now|available now|launches|is live)\b/i,
  /\b(january|february|march|april|may|june|july|august|september|october|november|december) update\b/i,
];
const MINOR = [
  /\bhot ?fix\b/i, /\bpatch\b/i, /\bfix(es|ed)?\b/i, /\bbug\b/i, /\bstability\b/i, /\bmaintenance\b/i,
  /\bv?\d+\.\d+\.\d+\b/, /\bupdate \d+(\.\d+)+\b/i, /\btitle update\b/i,
];
const NEWS = [
  /\bsale\b/i, /\bdiscount\b/i, /\bsurvey\b/i, /\bcommunity (spotlight|showcase)\b/i, /\bfan ?art\b/i,
  /\bmerch\b/i, /\bdev(eloper)? ?blog\b/i, /\broadmap\b/i, /\brecap\b/i, /\blivestream\b/i, /\bgiveaway\b/i, /\bstream(ing)? schedule\b/i, /\bweekly\b/i, /\bnominat/i, /\bawards?\b/i,
];

// terugkerende events/beloningen: geen nieuwe content, wel iets te doen → minor
const EVENT = [/\bfestival playlist\b/i, /\bseasonal\b/i, /\bthis week'?s\b/i, /\bweekly\b/i, /\blimited[- ]time\b/i, /\bthis (holiday )?season\b/i, /\breward\b/i];

export function classify(title, body = '', tags = []) {
  const t = title || '';
  const isPatchTag = tags.includes('patchnotes');
  const hit = (list, s) => list.find(r => r.test(s));

  const e = hit(EVENT, t);
  if (e) return { kind: 'minor', why: `event: "${t.match(e)[0]}"` };
  if (hit(NEWS, t)) return { kind: 'news', why: 'nieuws/promo' };

  const m = hit(MAJOR, t);
  if (m) return { kind: 'major', why: `titel: "${t.match(m)[0]}"` };

  // x.0.0 of x.0 = grote versie
  const ver = t.match(/\b(\d+)\.(\d+)(?:\.(\d+))?\b/);
  if (ver && ver[2] === '0' && (!ver[3] || ver[3] === '0')) return { kind: 'major', why: `versie ${ver[0]}` };

  const n = hit(MINOR, t);
  if (n || isPatchTag) {
    // lange patch notes met veel "new/added" = toch nieuwe content
    const adds = (body.match(/\b(new|added|introduc\w*)\b/gi) || []).length;
    if (body.length > 8000 && adds >= 12) return { kind: 'major', why: `lange notes, ${adds}× nieuw/toegevoegd` };
    return { kind: 'minor', why: n ? `titel: "${t.match(n)[0]}"` : 'Steam-tag patchnotes' };
  }
  if (hit(NEWS, t)) return { kind: 'news', why: 'nieuws/promo' };

  // aankondiging zonder duidelijke woorden: veel "new" in de tekst → content
  const adds = (body.match(/\bnew\b/gi) || []).length;
  if (adds >= 15) return { kind: 'major', why: `${adds}× "new" in tekst` };
  return { kind: 'news', why: 'geen updatewoorden' };
}

// BBCode/HTML weg, eerste ~240 tekens als samenvatting
export function summarize(s = '') {
  const txt = s
    .replace(/\{STEAM_CLAN_IMAGE\}\S*/g, ' ')
    .replace(/\[\/?[a-z0-9*]+(=[^\]]*)?\]/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const cut = txt.length > 240 ? txt.slice(0, 237).replace(/\s+\S*$/, '') + '…' : txt;
  return cut.replace(/\[[^\]]*…$/, '…').replace(/\*{3,}/g, '').trim();
}
