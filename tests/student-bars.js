// A tab that a lesson opens on certain bars, the loop hint, the screen lock and the simple student screen. Made-up songs only.
// Run: python3 -m http.server 8123 (in the project folder), then: node tests/student-bars.js   (SHOTS=/folder saves pictures, BROWSER=webkit, SIZE=phone or desktop runs one of them)
const pw = require('playwright'), fs = require('fs'), path = require('path');
const WK = process.env.BROWSER === 'webkit', ORIGIN = process.env.ORIGIN || 'http://localhost:8123', SHOTS = process.env.SHOTS, wait = ms => new Promise(r => setTimeout(r, ms));
const bar = f => ({ ts: [4, 4], ro: false, rc: 0, b: [1, 2, 3, 4].map(s => ({ d: 4, dot: false, tu: false, r: false, n: { [s]: { f } } })) });
const song = (title, n, more = {}) => ({ id: 'x' + n, title, tempo: 100, tuning: 'std', capo: 0, upd: 5, bars: Array.from({ length: n }, (_, i) => bar(i % 9)), ...more });
const SIZES = { phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 } };
const SID = 'TestAAAA0001', KEY = 'tabstorage.v1.s.' + SID;
let bad = 0;
async function run(b, name, size) {
  const ok = (t, v, x) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, t, v ? '' : JSON.stringify(x) || ''); };
  const c = await b.newContext(size), p = await c.newPage(), errs = []; p.setDefaultTimeout(8000);
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await c.route(/googleapis|gstatic/, r => r.fulfill({ status: 200, body: '', contentType: 'text/css' }));
  await c.route('**/parent.html', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><script>window.MSG=null;addEventListener("message",e=>{if(e.data&&e.data.type==="sp-ready"&&MSG)e.source.postMessage(MSG,location.origin)})</script>' }));
  await c.route(/\/old\.html/, r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(__dirname, '../versions/tabstorage-v1.0.39.html')) }));
  await c.addInitScript(() => { window.WL = []; const o = { request: async () => { const s = { released: false, release: async () => { s.released = true; WL.push('off'); } }; WL.push('on'); return s; } }; try { Object.defineProperty(navigator, 'wakeLock', { value: o, configurable: true }); } catch (e) {} });
  const shot = async n => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '-' + name + '.png') }); };
  // Guitar Pro files, made by the app itself
  await p.goto(ORIGIN + '/index.html'); await p.waitForFunction(() => window.__tab && __tab.api());
  const mk = (sg, all) => p.evaluate(([sg, all]) => { const st = new alphaTab.Settings(), im = new alphaTab.importer.AlphaTexImporter(); im.initFromString(__tab.songTex(sg, { title: true, all }), st); return [...new alphaTab.exporter.Gp7Exporter().export(im.readScore(), st)]; }, [sg, all]);
  const long = await mk(song('Long song', 60)), dropd = await mk(song('Low song', 6, { tuning: 'dropd' })), cust = await mk(song('Odd song', 6, { tuning: 'custom', ct: ['E4', 'B3', 'G3', 'D3', 'A2', 'B1'] }));
  const two = await p.evaluate(sg => { const s = structuredClone(sg); s.tks = [{ id: 't1', nm: 'Gtr 1' }, { id: 't2', nm: 'Gtr 2', f: { tuning: 'std', capo: 0 } }]; s.ti = 0; s.bars.forEach(b => { b.o = { t2: { b: structuredClone(b.b) } }; }); const st = new alphaTab.Settings(), im = new alphaTab.importer.AlphaTexImporter(); im.initFromString(__tab.songTex(s, { title: true, all: true }), st); return [...new alphaTab.exporter.Gp7Exporter().export(im.readScore(), st)]; }, song('Two tracks', 12));
  await p.goto(ORIGIN + '/parent.html');
  const reset = () => p.evaluate(() => localStorage.clear());
  const open = async (msg, { hash = '#from-student', q = '', page = 'index.html' } = {}) => {
    await p.evaluate(([msg, src]) => { if (msg) { const f = x => ({ ...x, bytes: new Uint8Array(x.bytes) }); window.MSG = msg.files ? { ...msg, files: msg.files.map(f) } : f(msg); } else window.MSG = null; document.querySelectorAll('iframe').forEach(x => x.remove()); const f = document.createElement('iframe'); f.src = src; document.body.append(f); }, [msg, '/' + page + '?student=1&sid=' + SID + q + hash]);
    const f = await (await p.waitForSelector('iframe')).contentFrame(); await f.waitForFunction(() => window.__tab && __tab.api()); await wait(1500); return f;
  };
  const tab = (bytes, more = {}) => ({ type: 'sp-tab', name: 'x.gp', bytes, ...more });
  const st = f => f.evaluate(() => { const s = __tab.sel, sh = document.getElementById('sheet').getBoundingClientRect(), r = [...document.querySelectorAll('.selr')].map(x => x.getBoundingClientRect()), lr = __tab.loopRange();
    return { t: __tab.song.title, sel: s && [s.a.bar + 1, s.b.bar + 1], loop: __tab.set.loop, api: __tab.api().isLooping, bars: lr && [lr.startTick / 3840 + 1, lr.endTick / 3840], play: __tab.diag().state, top: document.getElementById('sheet').scrollTop, y: r.length ? Math.round(r[0].top - sh.top) : null, n: __tab.db.songs.length, cur: __tab.cur.bar + 1 }; });
  const saved = () => p.evaluate(k => { const j = JSON.parse(localStorage.getItem(k)); return { loop: j.set.loop, songs: j.songs.map(({ upd, ...x }) => x) }; }, KEY);
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), toast = f => f.evaluate(() => document.getElementById('toast').classList.contains('show') ? document.getElementById('toast').textContent : '');
  const vis = (f, sel) => f.locator(sel).isVisible();

  let f = await open(tab(long, { bars: { from: 33, to: 40 } })), s = await st(f);
  ok('new song opens on its bars, looped, not playing', eq(s.sel, [33, 40]) && s.loop && s.api && eq(s.bars, [33, 40]) && s.play === 0 && s.n === 1, s);
  ok('the first bar is at the top of the screen', s.y !== null && s.y >= 0 && s.y < 120, s); await shot('segment');
  await wait(500); ok('the automatic loop is not saved as the student\'s setting', (await saved()).loop === false);
  const before = (await saved()).songs;
  f = await open(tab(long, { bars: { from: 5, to: 5 } })); s = await st(f);
  ok('a saved song, one bar', eq(s.sel, [5, 5]) && eq(s.bars, [5, 5]) && s.loop && s.n === 1, s); await wait(400); ok('the saved song is unchanged', eq((await saved()).songs, before));
  await f.waitForFunction(() => __tab.diag().ready, null, { timeout: 20000 }).catch(() => {});
  await f.click('#kPlay'); await f.waitForFunction(() => __tab.diag().state === 1, null, { timeout: 20000 }); await wait(700);
  let k = await f.evaluate(() => ({ r: __tab.api().playbackRange, t: __tab.api().tickPosition, w: WL.join() }));
  ok('playing stays inside the bar, and the screen stays on', k.r && k.r.startTick === 4 * 3840 && k.r.endTick === 5 * 3840 && k.t >= 4 * 3840 && k.w === 'on', k);
  await f.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await wait(100);
  await f.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await wait(100);
  ok('asked for again on return', await f.evaluate(() => WL.join()) === 'on,off,on', await f.evaluate(() => WL.join()));
  await f.click('#kStop'); await wait(200); ok('released on stop', await f.evaluate(() => WL.join()) === 'on,off,on,off');
  for (const bars of [{ from: 8, to: 5 }, { from: 5, to: 61 }, { from: 0, to: 3 }, { from: 5 }, { from: '5', to: '6' }, 'x', null]) { f = await open(tab(long, { bars })); s = await st(f); ok('opens as before: ' + JSON.stringify(bars), !s.sel && !s.loop && s.top === 0 && s.cur === 1 && s.t === 'Long song', s); }
  f = await open(tab(long)); s = await st(f); ok('no bars: opens as before', !s.sel && !s.loop && s.top === 0, s);

  // a tap keeps the lesson's bars and their loop
  const press = (x, o) => size.hasTouch ? p.touchscreen.tap(...x) : p.mouse.click(...x, o), at = (bar, beat) => f.evaluate(([bar, beat]) => { const m = __tab.api().renderer.boundsLookup.findMasterBarByIndex(bar - 1), sh = document.getElementById('sheet'), sr = sh.getBoundingClientRect(), R = () => document.getElementById('at').getBoundingClientRect(), y0 = R().y + m.realBounds.y; if (y0 < sr.top || y0 + m.realBounds.h > sr.bottom) sh.scrollTop += y0 - sr.top - 50; const r = R(), b = m.bars[m.bars.length - 1], x = b.beats[beat]; return [r.x + x.onNotesX, r.y + b.visualBounds.y + b.visualBounds.h / 2]; }, [bar, beat]);
  const tick = () => f.evaluate(() => __tab.api().tickPosition), T = (b, k = 0) => (b - 1) * 3840 + k * 960, seg = (s, a, b) => eq(s.sel, [a, b]) && s.loop && s.api && eq(s.bars, [a, b]);
  const drag = async (a, b) => { if (size.hasTouch) { if (WK) return false; const cdp = await c.newCDPSession(p), t = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] }); await t('touchStart', a); await wait(600); await t('touchMove', b); await wait(100); await t('touchEnd'); } else { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(a[0] + 20, a[1], { steps: 3 }); await p.mouse.move(...b, { steps: 5 }); await p.mouse.up(); } return true; };
  const playing = v => f.waitForFunction(v => (__tab.diag().state === 1) === v, v, { timeout: 20000 });
  f = await open(tab(long, { bars: { from: 2, to: 3 } })); await f.waitForFunction(() => __tab.diag().ready, null, { timeout: 20000 }).catch(() => {});
  await press(await at(3, 1)); s = await st(f); ok('a tap inside keeps the bars and the loop, and does not start playing', seg(s, 2, 3) && s.play === 0 && s.cur === 3, s); ok('the tapped place is marked', await vis(f, '#curCol')); await shot('tap-inside');
  await press(await at(1, 1)); s = await st(f); ok('a tap outside changes nothing', seg(s, 2, 3) && s.cur === 3, s);
  await f.click('#kPlay'); await playing(true); await wait(150); k = await tick(); ok('playing starts at the tapped beat', k >= T(3, 1) - 20 && k < T(4), k);
  let seen = []; for (let i = 0; i < 30; i++) { seen.push(await tick()); await wait(100); } ok('then the loop goes over all of its bars', seen.some(x => x < T(2, 2)) && seen.every(x => x >= T(2) - 20 && x <= T(4) + 20), seen);
  await press(await at(2, 0)); await wait(150); k = await tick(); s = await st(f); ok('a tap inside while playing goes on from there', seg(s, 2, 3) && s.play === 1 && k >= T(2) - 20 && k < T(2, 2), [k, s]);
  await press(await at(4, 1)); await wait(150); k = await tick(); s = await st(f); ok('a tap outside while playing changes nothing', seg(s, 2, 3) && s.play === 1 && k < T(4) && !!await f.evaluate(() => __tab.api().playbackRange), [k, s]);
  await f.click('#kPlay'); await playing(false); await press(await at(1, 0)); await f.click('#kPlay'); await playing(true); k = await tick(); ok('pause, a tap outside, play: goes on inside the bars', k >= T(2) && k <= T(4), k); await f.click('#kStop'); await playing(false);
  if (!size.hasTouch) { await press(await at(5, 1), { button: 'right' }); s = await st(f); ok('a right click outside changes nothing', seg(s, 2, 3), s); }
  await f.click('#kLoop'); s = await st(f); ok('the loop button turns the bars off', !s.sel && !s.loop && !s.api && !await f.evaluate(() => __tab.api().playbackRange), s);
  await press(await at(1, 2)); s = await st(f); ok('then a tap works anywhere', s.cur === 1 && !s.sel, s); await f.click('#kPlay'); await playing(true); await wait(150); k = await tick(); ok('and the song plays from it', k >= T(1, 2) - 20 && k < T(2), k); await f.click('#kStop'); await playing(false);
  await f.click('#kLoop'); s = await st(f); ok('again: the lesson\'s bars are back', seg(s, 2, 3) && s.cur === 2 && /2–3/.test(await toast(f)), s); await wait(400); ok('and the loop is still not saved', (await saved()).loop === false);
  if (await drag(await at(1, 1), await at(2, 2))) { s = await st(f); ok('selecting other bars replaces them', seg(s, 1, 2), s); await press(await at(4, 1)); s = await st(f); ok('and a tap outside keeps the new ones', seg(s, 1, 2), s); await f.click('#kPlay'); await playing(true); await wait(150); k = await tick(); ok('new bars play from their start', k < T(1, 2), k); await f.click('#kStop'); await playing(false); await f.click('#kLoop'); await f.click('#kLoop'); s = await st(f); ok('off and on brings back the lesson\'s bars', seg(s, 2, 3), s); }
  f = await open(tab(long));

  // the loop hint, and that the way it describes really selects
  await f[size.hasTouch ? 'tap' : 'click']('#kLoop'); const hint = await toast(f); ok('hint for a loop with nothing selected', size.hasTouch ? /לחיצה ארוכה/.test(hint) : /גרירה עם העכבר/.test(hint), hint); await shot('loop-hint');
  const pt = await f.evaluate(() => { const bl = __tab.api().renderer.boundsLookup, r = document.getElementById('at').getBoundingClientRect(), a = bl.findMasterBarByIndex(1).realBounds, b = bl.findMasterBarByIndex(2).realBounds; const q = x => [r.x + x.x + x.w / 2, r.y + x.y + x.h * .8]; return [q(a), q(b)]; });
  if (size.hasTouch && !WK) { const cdp = await c.newCDPSession(p), t = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] }); await t('touchStart', pt[0]); await wait(600); await t('touchMove', pt[1]); await wait(100); await t('touchEnd'); }
  else if (!size.hasTouch) { await p.mouse.move(...pt[0]); await p.mouse.down(); await p.mouse.move(pt[0][0] + 20, pt[0][1], { steps: 3 }); await p.mouse.move(...pt[1], { steps: 5 }); await p.mouse.up(); }
  if (!size.hasTouch || !WK) { s = await st(f); ok('the described gesture selects', eq(s.sel, [2, 3]) && eq(s.bars, [2, 3]), s); }
  if (!size.hasTouch || !WK) { await press(await at(1, 1)); s = await st(f); ok('no bars from a lesson: a tap clears a selection as before', !s.sel && s.loop, s); }
  await wait(4200); await f.click('#kLoop'); await wait(400); ok('the student\'s own loop is saved', (await saved()).loop === false);

  // simple screen
  const shown = async () => { const o = []; for (const x of ['#bLib', '#bSet', '#kPlay', '#kStop', '#kLoop', '#kMetro', '#kSlow', '#spdTxt', '#kFast', '#zOut', '#zIn']) if (!await vis(f, x)) o.push(x); for (const x of ['#bHear', '#bExport', '#kSnd', '#kTrk', '#bFb', '#bTempo', '#bBar', '#bTun', '.keys']) if (await vis(f, x)) o.push('!' + x); return o; };
  ok('only the practice buttons', eq(await shown(), []), await shown()); ok('names under loop and metronome', eq(await f.locator('.kl:visible').allTextContents(), ['לופ', 'מטרונום'])); await shot('after');
  ok('nothing is cut', await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.tp button,.top button')].filter(x => x.offsetParent).every(x => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && x.scrollWidth <= x.clientWidth + 1 && x.scrollHeight <= x.clientHeight + 1; })));
  await f.click('#bSet'); await shot('settings'); ok('export and sound are in the settings', eq(await f.locator('#dlgB .btns').first().locator('button').allTextContents(), ['ייצוא', 'צליל']));
  await f.click('#dlgB button:text-is("ייצוא")'); ok('export opens', await f.locator('#dlgB button').count() > 5 && /ייצוא/.test(await f.textContent('#dlgT')), await f.textContent('#dlgT')); await f.click('#dlgX');
  await f.click('#bSet'); await f.click('#dlgB button:text-is("צליל")'); ok('sound opens', await f.textContent('#dlgT') === 'צליל'); await f.click('#dlgX');
  await f.click('#bSet'); await f.locator('#dlgB .fld', { hasText: 'צוואר גיטרה' }).locator('.sw').click(); await f.click('#dlgX'); ok('the fretboard opens from the settings', await vis(f, '#fb')); await f.evaluate(() => document.getElementById('bFb').click());
  f = await open(tab(dropd)); ok('a tuning that is not standard is shown', await vis(f, '#bTun') && await f.textContent('#tunTxt') === 'Drop D' && !await vis(f, '#bTempo')); await shot('tuning');
  f = await open(tab(cust)); ok('a tuning with no name shows its notes', await f.textContent('#tunTxt') === 'B A D G B E', await f.textContent('#tunTxt'));
  await reset(); f = await open(tab(two, { bars: { from: 3, to: 4 } })); await f.click('#dlgB .trk button >> nth=1'); await wait(900); s = await st(f); ok('a file that asks for a track: the bars are kept', eq(s.sel, [3, 4]) && s.loop, s);
  await f.click('#bSet'); await f.click('#dlgB button:text-is("ערוצים")'); await f.click('#dlgB .trk button >> nth=0'); await wait(900); s = await st(f); ok('changing the track keeps the bars', eq(s.sel, [3, 4]) && s.loop, s);
  await reset(); f = await open(tab(two, { bars: { from: 3, to: 4 } })); await f.click('#dlgB .btns button'); await wait(900); await f.click('#bSet'); await f.click('#dlgB button:text-is("ערוצים")'); await f.click('#dlgB .trk button >> nth=1'); await wait(900); s = await st(f); ok('all the tracks: changing the track keeps the bars', eq(s.sel, [3, 4]) && s.loop, s);
  await reset(); f = await open({ type: 'sp-tabs', files: [{ name: 'a.gp', bytes: long }, { name: 'b.gp', bytes: dropd }] }); s = await st(f); ok('the tabs list opens as before', s.n === 2 && !s.sel && !s.loop, s);
  f = await open(tab(long, { bars: { from: 2, to: 3 } }), { q: '&lang=en' }); await f.click('#kLoop'); await f.click('#kLoop'); await wait(100); ok('English: loop on bars', await toast(f) === 'Loop on bars 2–3', await toast(f)); await f.click('#bLib'); await f.click('.songs .nm:text-is("Low song")'); await wait(600); s = await st(f); ok('another song: the loop goes back', !s.sel && !s.loop && !s.api, s);
  await f.click('#kLoop'); await wait(100); ok('English', /select a part to loop$/.test(await toast(f)) && eq(await f.locator('.kl:visible').allTextContents(), ['Loop', 'Metronome'])); await f.click('#bSet'); ok('no Hebrew in the settings', !/[\u0590-\u05FF]/.test(await f.evaluate(() => document.getElementById('dlgB').textContent))); await shot('english'); await f.click('#dlgX'); await f.click('#kLoop');

  // the editor and a shared link stay as they were
  const link = await f.evaluate(() => __tab.shareName(__tab.song, 0, 1));
  await p.goto(ORIGIN + '/index.html'); await p.waitForFunction(() => window.__tab && __tab.api()); await wait(500);
  ok('editor: everything is where it was', eq(await Promise.all(['#bExport', '#bHear', '#bFb', '#bTempo', '#bTun', '#bBar', '.kl'].map(x => p.locator(x).first().isVisible())), [true, true, true, true, true, true, false]));
  await p.evaluate(() => { __tab.set.loop = true; __tab.selectBar(); }); f = p; await press(await at(2, 1)); ok('editor: a tap clears a selection as before', await p.evaluate(() => { __tab.set.loop = false; return !__tab.sel && __tab.cur.bar === 1; }));
  await p.click('#bSet'); ok('editor: same settings', !/ייצוא|צליל|צוואר/.test(await p.textContent('#dlgB'))); await p.click('#dlgX');
  await p.goto(ORIGIN + '/index.html?student=1#' + link); await p.waitForFunction(() => window.__tab && __tab.api() && document.body.classList.contains('stm')); await wait(500);
  ok('shared link: everything is where it was', eq(await Promise.all(['#bExport', '#kSnd', '#bFb', '.kl'].map(x => p.locator(x).first().isVisible())), [true, true, true, false]));
  await p.evaluate(() => { __tab.set.loop = true; __tab.selectBar(); }); f = p; await press(await at(2, 1)); ok('shared link: a tap clears a selection as before', await p.evaluate(() => !__tab.sel && __tab.cur.bar === 1));
  if (SHOTS) { await p.goto(ORIGIN + '/parent.html'); await reset(); await open(tab(long), { page: 'old.html' }); await shot('before'); }
  ok('no errors', !errs.length, errs); await c.close();
}
(async () => { const b = await pw[WK ? 'webkit' : 'chromium'].launch(WK ? {} : { args: ['--autoplay-policy=no-user-gesture-required'] }); for (const n in SIZES) if (!process.env.SIZE || process.env.SIZE === n) await run(b, n, SIZES[n]); await b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0); })();
