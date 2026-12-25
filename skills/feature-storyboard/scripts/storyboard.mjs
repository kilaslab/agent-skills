#!/usr/bin/env node
// Builds one self-contained storyboard.html from a JSON spec and real screens (HTML files or images).
//   node storyboard.mjs spec.json --check         check the flow only: no screens and no browser needed
//   node storyboard.mjs spec.json [--out <dir>]   take the screens, mark the pressed controls, write the board
// Exit code 1, and no board, when a step has no visible cause or a pressed control cannot be found.
// Spec format: references/spec.md
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const outAt = args.indexOf('--out');
const outArg = outAt >= 0 ? args[outAt + 1] : undefined;
const specArg = args.find((a, i) => !a.startsWith('--') && (outAt < 0 || i !== outAt + 1));
if (!specArg || (outAt >= 0 && !outArg)) {
  console.error('Usage: node storyboard.mjs <spec.json> [--check] [--out <dir>]');
  process.exit(2);
}
const specFile = path.resolve(specArg);
const base = path.dirname(specFile);
const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
const out = path.resolve(outArg ?? path.join(base, 'storyboard-out'));

const LABELS = {
  en: { pressed: 'Pressed. The next screen is the result.', side: 'Another path.', next: 'Continue to step', back: 'Back to step', enlarge: 'Enlarge step', close: 'Close' },
  id: { pressed: 'Ditekan. Layar berikutnya adalah hasilnya.', side: 'Jalur lain.', next: 'Lanjut ke langkah', back: 'Kembali ke langkah', enlarge: 'Perbesar langkah', close: 'Tutup' },
};
const lang = spec.lang ?? 'en';
const label = { ...(LABELS[lang] ?? LABELS.en), ...spec.labels };
const devices = { laptop: { w: 1440, h: 900 }, tablet: { w: 820, h: 1180 }, phone: { w: 390, h: 844 }, ...spec.devices };
const isImage = (screen) => /\.(png|jpe?g|webp)$/i.test(screen);
const plain = (t = '') => t.replaceAll('**', '');
const problems = [];
const stop = () => {
  if (!problems.length) return;
  for (const p of new Set(problems)) console.log('PROBLEM', p);
  process.exit(1);
};

// 0. The shape: every part has a title and is not empty.
const list = (parent, key, where) => {
  if (Array.isArray(parent?.[key]) && parent[key].length) return parent[key];
  problems.push(`${where}: "${key}" is missing or empty`);
  return [];
};
if (!spec.title) problems.push('spec: "title" is missing');
if (!spec.who) problems.push('spec: "who" is missing');
list(spec, 'stories', 'spec').forEach((story, si) => {
  const at = `story ${si + 1}`;
  if (!story.title) problems.push(`${at}: "title" is missing`);
  list(story, 'chapters', at).forEach((ch, ci) => {
    const inChapter = `${at}, chapter ${ci + 1}`;
    if (!ch.title) problems.push(`${inChapter}: "title" is missing`);
    [...list(ch, 'steps', inChapter), ...(ch.sidePaths ?? [])].forEach((s) => { if (!s.title) problems.push(`${inChapter}: a step has no "title"`); });
  });
});
stop();

// 1. The reading rules. They need only the spec, so check them before you draw a screen.
const all = [];
for (const [si, story] of spec.stories.entries()) {
  const steps = story.chapters.flatMap((c) => c.steps);
  steps.forEach((s, i) => { s.id = String(i + 1); });
  console.log(`\n${story.title}`);
  story.chapters.forEach((ch, ci) => {
    const inChapter = new Set(ch.steps.map((s) => Number(s.id)));
    const letters = {};
    for (const p of ch.sidePaths ?? []) {
      letters[p.at] = (letters[p.at] ?? 0) + 1;
      p.id = p.at + String.fromCharCode(96 + letters[p.at]);
      const where = `${story.title}, side path "${p.title}"`;
      if (!inChapter.has(p.at)) problems.push(`${where}: step ${p.at} is not in this chapter`);
      if (p.opens && steps[p.at - 1]) (steps[p.at - 1].branches ??= []).push(p);
      if (p.note) problems.push(`${where}: "note" is not drawn on a side path, use "text"`);
      if (!p.ends && !steps[p.returnsTo - 1]) problems.push(`${where}: give "returnsTo" (an existing step number) or "ends", so the reader knows where it goes`);
    }
    ch.steps.forEach((s, i) => {
      const where = `${story.title}, step ${s.id} "${s.title}"`;
      const next = ch.steps[i + 1];
      const nextChapter = story.chapters[ci + 1];
      if (next && !s.press && !next.note) problems.push(`${where}: nothing shows why the next screen appears. Add "press" here, or "note" on step ${next.id}`);
      if (!next && nextChapter && !s.press && !nextChapter.text) problems.push(`${where}: nothing shows why the next chapter starts. Add "press" here, or "text" on the next chapter`);
      if (!next && !nextChapter && s.press && !story.next) problems.push(`${where}: the last step has a press but no result. Add the screen that it opens, or "next" on the story`);
      if (i === 0 && s.note) problems.push(`${where}: "note" is not drawn on the first step of a chapter, use the chapter "text"`);
      const after = next ?? nextChapter?.steps[0];
      const who = spec.who?.[s.who]?.label ?? '?';
      console.log(`  ${s.id}. [${who}] ${plain(s.title)}${s.press ? ` -> ${plain(s.press)}` : ''}${s.note ? `  (before it: ${plain(s.note)})` : ''}`);
      if (after && after.who !== s.who) console.log(`     HANDOVER to [${spec.who?.[after.who]?.label ?? '?'}]: ${plain(s.press || after.note || nextChapter?.text)}`);
      for (const p of (ch.sidePaths ?? []).filter((x) => String(x.at) === s.id)) console.log(`     ${p.id}. ${plain(p.title)} -> ${p.ends ?? `${label.back} ${p.returnsTo}`}`);
    });
    for (const s of [...ch.steps, ...(ch.sidePaths ?? [])]) {
      const where = `${story.title}, ${s.id ?? ''} "${s.title}"`;
      const device = spec.who?.[s.who]?.device;
      if (!spec.who?.[s.who]) problems.push(`${where}: unknown "who": ${s.who}`);
      else if (!devices[device]) problems.push(`${where}: unknown device "${device}"`);
      if (Boolean(s.press) !== Boolean(s.target)) problems.push(`${where}: "press" and "target" belong together`);
      if (!checkOnly) {
        if (!s.screen || !fs.existsSync(path.join(base, s.screen))) problems.push(`${where}: no screen file ${s.screen}`);
        else if (isImage(s.screen) && [s.target, ...(s.branches ?? []).map((b) => b.opens)].some((t) => t && !t.startsWith('@'))) problems.push(`${where}: an image needs a fixed target "@x,y,width,height"`);
      }
      const next = ch.steps[ch.steps.indexOf(s) + 1];
      all.push({ s, where, next: ch.steps.includes(s) ? next : undefined });
    }
  });
}
console.log('');
stop();
if (checkOnly) {
  console.log('The flow is complete. Read each HANDOVER line: the screens must show how the next person or device gets there.');
  process.exit(0);
}

// 2. Take each screen in its state and find the pressed control.
const { chromium } = loadPlaywright();
const browser = await openBrowser();
const context = await browser.newContext({ deviceScaleFactor: 2 });
const warnings = new Set();
await Promise.all([0, 1, 2, 3].map(async (lane) => {
  for (let i = lane; i < all.length; i += 4) await shoot(all[i]);
}));
stop();
for (const w of warnings) console.log('CHECK', w);

// 3. Write the board, then one readable image per chapter for the stranger test.
fs.mkdirSync(out, { recursive: true });
const html = board();
const file = path.join(out, 'storyboard.html');
fs.writeFileSync(file, html);
const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
await page.goto(pathToFileURL(file).href);
for (const f of fs.readdirSync(out)) if (/^chapter-\d+-\d+(-\d+)?\.png$/.test(f)) fs.rmSync(path.join(out, f));
let images = 0;
for (const name of await page.locator('[data-chapter]').evaluateAll((l) => l.map((e) => e.dataset.chapter))) {
  // Show this chapter alone, below the legend and the story text, because the reader gets only the images.
  const { rows, width, height } = await page.evaluate((only) => {
    for (const c of document.querySelectorAll('[data-chapter]')) c.hidden = c.dataset.chapter !== only;
    for (const a of document.querySelectorAll('article')) a.hidden = !a.querySelector('[data-chapter]:not([hidden])');
    const tops = [...document.querySelectorAll('article:not([hidden]) [data-chapter]:not([hidden]) .step')].map((e) => Math.floor(e.getBoundingClientRect().top + scrollY) - 12);
    return { rows: [...new Set(tops)].sort((x, y) => x - y), width: innerWidth, height: document.documentElement.scrollHeight };
  }, name);
  // Cut only between rows, so each step is whole in one image.
  const cuts = [0];
  rows.slice(1).forEach((top, i) => { if ((rows[i + 2] ?? height) - cuts.at(-1) > 2000) cuts.push(top); });
  for (const [p, y] of cuts.entries()) {
    await page.screenshot({ fullPage: true, path: path.join(out, `chapter-${name}${cuts.length > 1 ? `-${p + 1}` : ''}.png`), clip: { x: 0, y, width, height: (cuts[p + 1] ?? height) - y } });
    images++;
  }
}
await browser.close();
console.log(`${file} (${(html.length / 1e6).toFixed(1)} MB)`);
console.log(`${images} chapter images for the stranger test in ${out}`);

async function shoot({ s, where, next }) {
  const file = path.join(base, s.screen);
  const size = devices[spec.who[s.who].device];
  const tab = await context.newPage();
  const fixedBox = (t) => {
    const [x, y, w, h, ...more] = t.slice(1).split(',').map(Number);
    return !more.length && w > 0 && h > 0 && x >= 0 && y >= 0 && x + w <= s.w && y + h <= s.h ? [x, y, w, h] : `target "${t}" must be "@x,y,width,height" inside the ${s.w}x${s.h} screen`;
  };
  const urlOf = (x) => {
    const url = pathToFileURL(path.join(base, x.screen));
    for (const [k, v] of Object.entries(x.state ?? {})) url.searchParams.set(k, v);
    return url.href;
  };
  const text = () => tab.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').trim());
  const box = async (target) => {
    const r = target.startsWith('@') ? fixedBox(target) : await tab.evaluate(findControl, target);
    if (Array.isArray(r)) return r;
    problems.push(`${where}: ${r}`);
  };
  const findBoxes = async () => {
    if (s.target) s.box = await box(s.target);
    for (const b of s.branches ?? []) b.from = await box(b.opens);
  };
  try {
    if (isImage(s.screen)) {
      const type = path.extname(file).slice(1).toLowerCase().replace('jpg', 'jpeg');
      s.src = `data:image/${type};base64,${fs.readFileSync(file).toString('base64')}`;
      [s.w, s.h] = await tab.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, s.src);
      await findBoxes();
      return;
    }
    [s.w, s.h] = [size.w, s.height ?? size.h];
    tab.on('pageerror', (e) => problems.push(`${where}: script error in ${s.screen}: ${e.message}`));
    await tab.setViewportSize({ width: s.w, height: s.h });
    await tab.goto(urlOf(s));
    await tab.evaluate(() => document.fonts.ready);
    await tab.waitForTimeout(200);
    await findBoxes();
    for (const c of await tab.evaluate(findCuts)) warnings.add(`${s.screen} ${JSON.stringify(s.state ?? {})}: content is cut: "${c}"`);
    s.src = `data:image/png;base64,${(await tab.screenshot({ animations: 'disabled' })).toString('base64')}`;
    // Press the control for real. The same file must then show the next step.
    if (s.box && !s.target.startsWith('@') && next?.screen === s.screen && next.who === s.who && !next.note) {
      const [x, y] = [s.box[0] + s.box[2] / 2, s.box[1] + s.box[3] / 2];
      if (await tab.evaluate(([x, y]) => Boolean(document.elementFromPoint(x, y).closest('input:not([type=checkbox],[type=radio],[type=button],[type=submit]),textarea,select')), [x, y])) return;
      await tab.mouse.click(x, y);
      await tab.waitForTimeout(400);
      const got = await text();
      await tab.goto(urlOf(next));
      if (got !== await text()) warnings.add(`${where}: the press in ${s.screen} does not show the text of step ${next.id}`);
    }
  } finally {
    await tab.close();
  }
}

// Runs in the page. Accepts only something that a person can press, and that nothing covers.
function findControl(target) {
  const CONTROL = 'button,a,label,input,textarea,select,summary,[onclick],[role=button],[role=tab],[role=switch],[role=menuitem],[role=option],[role=checkbox],[role=radio]';
  const find = (wanted) => [...document.querySelectorAll('body *')].filter((e) => !e.closest('svg') && (
    (e.innerText || '').replace(/\s+/g, ' ').trim() === wanted || e.getAttribute('aria-label') === wanted || e.placeholder === wanted || (e.tagName === 'INPUT' && e.value === wanted)));
  let [wanted, nth, named] = [target, undefined, find(target)];
  const numbered = target.match(/^(.*)#(\d+)$/s);
  if (!named.length && numbered) [wanted, nth, named] = [numbered[1], numbered[2], find(numbered[1])];
  const controls = [...new Set(named.map((e) => e.closest(CONTROL)).filter(Boolean))];
  const inner = controls.filter((e) => !controls.some((o) => o !== e && e.contains(o)));
  const rect = (e) => e.getBoundingClientRect();
  const usable = inner.filter((e) => {
    if (e.matches(':disabled,[aria-disabled=true]') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const r = rect(e);
    const hit = r.width && r.height ? document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) : null;
    return hit && e.contains(hit);
  });
  if (!named.length) return `"${wanted}" is not on this screen`;
  if (!inner.length) return `"${wanted}" is on this screen, but it is not a control that a person can press`;
  if (!usable.length) return `"${wanted}" is disabled, covered, hidden or below the visible part of the screen (set "height" on the step for a longer screen)`;
  if (usable.length > 1 && nth === undefined) return `${usable.length} controls match "${wanted}", add #0, #1, ...`;
  const e = usable[Number(nth ?? 0)];
  if (!e) return `there is no "${wanted}" number ${nth}`;
  const r = rect(e);
  return [r.x, r.y, r.width, r.height];
}

function findCuts() {
  return [...document.querySelectorAll('body *')].filter((e) => {
    const c = getComputedStyle(e);
    return !e.closest('svg') && c.overflow === 'hidden' && c.textOverflow !== 'ellipsis' && e.clientWidth > 1 && e.textContent.trim()
      && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1);
  }).slice(0, 5).map((e) => e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40));
}

function loadPlaywright() {
  for (const from of [process.cwd(), base, path.dirname(fileURLToPath(import.meta.url))]) {
    const require = createRequire(path.join(from, 'noop.js'));
    for (const name of ['playwright', 'playwright-core', '@playwright/test']) {
      try { return require(name); } catch { /* try the next place */ }
    }
  }
  console.error('Playwright is missing. In the folder of the spec, run: npm install --no-save playwright && npx playwright install chromium');
  process.exit(2);
}

async function openBrowser() {
  const tries = [{ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined }, { channel: 'chrome' }];
  let last;
  for (const t of tries) {
    try { return await chromium.launch(t); } catch (e) { last = e; }
  }
  console.error(`No browser. Run: npx playwright install chromium\n${last.message.split('\n')[0]}`);
  process.exit(2);
}

function esc(t = '') {
  return String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
}

function step(s, side, onward) {
  const who = spec.who[s.who];
  const pct = (v, total) => `${((v / total) * 100).toFixed(2)}%`;
  const ring = (b, id) => `<span class="ring${id ? ' other' : ''}" style="left:${pct(b[0], s.w)};top:${pct(b[1], s.h)};width:${pct(b[2], s.w)};height:${pct(b[3], s.h)}">${id ? `<b>${id}</b>` : ''}</span>`;
  const box = (s.box ? ring(s.box) : '') + (s.branches ?? []).map((b) => ring(b.from, b.id)).join('');
  const goes = side ? `<p class="goes">${s.ends ? esc(s.ends) : `${esc(label.back)} ${s.returnsTo}`}</p>` : '';
  return `<li class="step ${s.w > s.h ? 'wide' : 'tall'}">
<div class="top"><span class="num">${s.id}</span><span class="who">${esc(who.label)}</span></div>
<button type="button" class="screen" aria-label="${esc(label.enlarge)} ${s.id}"><img src="${s.src}" alt="${esc(plain(s.title))}" width="${s.w}" height="${s.h}">${box}</button>
<h4>${esc(s.title)}</h4>${s.text ? `<p>${esc(s.text)}</p>` : ''}${s.press ? `<p class="press"><span>${esc(s.press)}</span></p>` : ''}${goes}${onward ? `<p class="onward">${esc(onward)}</p>` : ''}</li>`;
}

function board() {
  const stories = spec.stories.map((story, si) => {
    const chapters = story.chapters.map((ch, ci) => {
      const onward = story.chapters[ci + 1] ? `${label.next} ${story.chapters[ci + 1].steps[0].id}` : story.next;
      const main = ch.steps.map((s, i) => {
        const next = ch.steps[i + 1];
        return step(s, false, !next && onward) + (next ? `<li class="arrow" aria-hidden="${next.note ? 'false' : 'true'}">${next.note ? `<span>${esc(next.note)}</span>` : ''}</li>` : '');
      }).join('\n');
      const side = ch.sidePaths?.length ? `<ol class="row side">${ch.sidePaths.map((s) => step(s, true)).join('\n')}</ol>` : '';
      return `<section class="chapter" data-chapter="${si + 1}-${ci + 1}"><h3>${esc(ch.title)}${ch.text ? ` <small>${esc(ch.text)}</small>` : ''}</h3>
<ol class="row">${main}</ol>${side}</section>`;
    }).join('\n');
    return `<article><h2>${esc(story.title)}</h2>${story.text ? `<p class="lead">${esc(story.text)}</p>` : ''}${chapters}</article>`;
  }).join('\n');
  return `<!doctype html>
<html lang="${esc(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(spec.title)}</title>
<style>
:root{color-scheme:light;--ink:#17181a;--mut:#5b5f66;--line:#e2e4e8;--red:#c8321f}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;padding:40px clamp(16px,3vw,48px) 80px;background:#f4f5f6;color:var(--ink);font:16px/24px system-ui,sans-serif}
h1,h2,h3,h4,p,ol{margin:0;padding:0}
h1{font-size:32px;line-height:40px}
.legend{display:flex;flex-wrap:wrap;gap:8px 24px;margin-top:12px;color:var(--mut)}
.legend span{display:flex;align-items:center;gap:8px}
.legend span::before{content:"";width:26px;height:18px;border-radius:5px;border:3px solid var(--red)}
.legend .other::before{border:0;border-radius:9px;background:#ffe3a3}
article{margin-top:56px}
h2{font-size:26px;line-height:34px}
.lead{max-width:70ch;margin-top:4px;color:var(--mut)}
.chapter{margin-top:20px;padding:24px;border-radius:14px;background:#fff;box-shadow:0 0 0 1px var(--line)}
h3{font-size:20px;line-height:28px}
h3 small{margin-left:8px;font-size:16px;font-weight:400;color:var(--mut)}
.row{display:flex;flex-wrap:wrap;align-items:flex-start;gap:32px 0;margin-top:20px;list-style:none}
.step{width:min(640px,100%)}
.step.tall{width:264px}
.top{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.num{min-width:32px;padding:0 9px;border-radius:16px;background:var(--ink);color:#fff;font-weight:700;line-height:32px;text-align:center}
.who{padding:0 12px;border-radius:14px;background:#eceef1;font-size:14px;font-weight:600;line-height:28px}
.screen{position:relative;display:block;width:100%;padding:0;border:0;border-radius:12px;background:#fff;box-shadow:0 0 0 1px rgb(23 24 26/.14),0 1px 2px rgb(23 24 26/.12);cursor:zoom-in;overflow:hidden}
.tall .screen{border-radius:20px}
.screen:focus-visible,dialog button:focus-visible{outline:3px solid var(--ink);outline-offset:3px}
.screen img{display:block;width:100%;height:auto}
.ring{position:absolute;border-radius:6px;outline:3px solid var(--red);outline-offset:1px}
.ring.other{outline-color:#e0a100}
.ring b{position:absolute;right:-6px;top:-14px;padding:0 6px;border-radius:9px;background:#ffe3a3;color:#5c3b00;font:700 12px/18px system-ui,sans-serif}
h4{margin-top:12px;font-size:17px;line-height:24px}
.step p{color:var(--mut)}
.step .press{display:flex;gap:8px;margin-top:4px;color:var(--red);font-weight:500}
.press::before{content:"";flex:none;width:14px;height:14px;margin-top:5px;border:3px solid currentColor;border-radius:4px}
.step .goes{margin-top:4px;color:var(--ink);font-weight:600}
.goes::before{content:"↳ "}
.arrow{display:flex;flex-direction:column;justify-content:flex-end;width:88px;height:200px;padding:0 8px;font-size:14px;line-height:18px;font-weight:600;text-align:center}
.arrow::after{content:"→";font-size:32px;line-height:36px;font-weight:400;color:var(--mut)}
.step .onward{width:max-content;max-width:100%;margin-top:12px;padding:0 14px;border-radius:18px;background:var(--ink);color:#fff;font-size:14px;font-weight:600;line-height:36px}
.side{gap:32px 40px;margin-top:28px;padding-top:24px;border-top:2px dashed var(--line)}
.side .num{background:#ffe3a3;color:#5c3b00}
.side .step.wide{width:min(480px,100%)}
dialog{width:min(96vw,1440px);max-height:96vh;padding:12px;border:0;border-radius:14px;background:#fff}
dialog::backdrop{background:rgb(0 0 0/.6)}
dialog .screen{cursor:default;width:auto;margin:auto}
dialog .screen img{max-height:calc(96vh - 80px);width:auto;max-width:100%}
dialog button.close{display:block;height:44px;margin-left:auto;padding:0 14px;border:0;background:none;font:600 15px/20px system-ui,sans-serif;cursor:pointer}
@media (max-width:700px){.step,.step.tall{width:100%}.arrow{width:100%;height:auto;padding:0}.arrow::after{content:"↓"}}
</style>
</head>
<body>
<header><h1>${esc(spec.title)}</h1><div class="legend"><span>${esc(label.pressed)}</span><span class="other">${esc(label.side)}</span></div></header>
<main>${stories}</main>
<dialog aria-label="${esc(spec.title)}"><button type="button" class="close">${esc(label.close)}</button><div class="screen"></div></dialog>
<script>
const box = document.querySelector('dialog');
for (const b of document.querySelectorAll('button.screen')) b.addEventListener('click', () => { box.querySelector('.screen').replaceChildren(...[...b.childNodes].map((n) => n.cloneNode(true))); box.showModal(); });
box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('.close')) box.close(); });
</script>
</body>
</html>
`;
}
