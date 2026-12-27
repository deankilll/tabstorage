// Shared links, plain entry and scrolling behind dialogs, on a phone and a desktop size. Made-up songs only.
// Run: python3 -m http.server 8123 (in the project folder), then: node tests/links-and-dialogs.js
const { chromium } = require('playwright');
const URL0 = process.env.URL0 || 'http://localhost:8123/index.html', wait = ms => new Promise(r => setTimeout(r, ms));
const bar = f => ({ ts: [4, 4], ro: false, rc: 0, b: [1, 2, 3, 4].map(s => ({ d: 4, dot: false, tu: false, r: false, n: { [s]: { f } } })) });
const song = (id, title, f) => ({ id, title, tempo: 100, tuning: 'std', capo: 0, upd: 5, bars: [bar(f), bar(f)] });
const SIZES = { phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, desktop: { viewport: { width: 1280, height: 800 } } };
let bad = 0;
async function run(b, name, size) {
  const ok = (t, v) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, t); };
  const open = async (hash = '', query = '') => {
    const c = await b.newContext(size), p = await c.newPage(); p.setDefaultTimeout(5000); p.errs = [];
    await c.route(/googleapis|gstatic/, r => r.fulfill({ status: 200, body: '', contentType: 'text/css' }));
    p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); });
    await p.addInitScript(s => { if (!localStorage.getItem('tabstorage.v1')) localStorage.setItem('tabstorage.v1', s); }, JSON.stringify({ songs: [song('a', 'Mine', 1), song('b', 'Open', 2)], cur: 'b', set: { metro: false, mv: 1, hear: false } }));
    await p.goto(URL0 + query + hash); await p.waitForFunction(() => window.__tab && __tab.api() && document.getElementById('loading').hidden); await wait(300); return p;
  };
  const st = p => p.evaluate(() => ({ stu: document.body.classList.contains('stm'), t: __tab.song.title, dlg: !document.getElementById('ov').hidden || !document.getElementById('ask').hidden, n: __tab.db.songs.length, b: JSON.stringify(__tab.db.songs.find(s => s.id === 'b')) }));
  const tap = async (p, h) => { await p.evaluate(h => { const a = document.createElement('a'); a.href = '#' + h; document.body.append(a); a.click(); a.remove(); }, h); await wait(600); };
  const shows = async (p, t, n) => { const s = await st(p); return s.stu && s.t === t && !s.dlg && s.n === n; };

  let p = await open(), s = await st(p); const B = s.b;
  ok('plain entry: last song, no dialog', !s.stu && s.t === 'Open' && !s.dlg);
  await p.click('#bLib'); ok('the song list opens from its button', (await st(p)).dlg);
  const [A, own] = await p.evaluate(async () => { const x = JSON.parse(JSON.stringify(__tab.db.songs[0])); x.title = 'Link'; return [await __tab.shareName(x, 0, 1), await __tab.shareName(__tab.db.songs[0], 0, 1)]; });
  await tap(p, A); ok('link over the open song list', await shows(p, 'Link', 3)); ok('the song in the editor is unchanged', (await st(p)).b === B);
  await tap(p, A); ok('the same link again', await shows(p, 'Link', 3));
  await p.click('#bEdit'); ok('the button moves to the editor', !(await st(p)).stu);
  await p.click('#bLib'); await p.locator('#dlgB [aria-label="מחק"]').first().click(); ok('delete question is open', await p.evaluate(() => !document.getElementById('ask').hidden));
  await tap(p, A); ok('link over a delete question deletes nothing', await shows(p, 'Link', 3));
  ok('no errors', !p.errs.length); await p.context().close();

  p = await open(); await p.keyboard.press('k'); await p.locator('#dlgB input').first().fill('Renamed'); await tap(p, A);
  ok('link over the song details: typed title stays in its own song', await shows(p, 'Link', 3) && JSON.parse((await st(p)).b).title === 'Renamed'); await p.context().close();

  p = await open(); await p.evaluate(h => history.replaceState(null, '', '#' + h), A);
  await p.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); await wait(500); ok('back from memory with the link in the address', await shows(p, 'Link', 3)); await p.context().close();
  p = await open(); await p.evaluate(h => { history.replaceState(null, '', '#' + h); return Promise.all([__tab.checkHash(), __tab.checkHash()]); }, A); ok('a link that arrives twice makes one song', await shows(p, 'Link', 3)); await p.context().close();
  p = await open(); await tap(p, own); ok('a link of a song that is here opens that song', await shows(p, 'Mine', 2)); await p.context().close();
  p = await open('#' + A + '.'); ok('a dot after the link', await shows(p, 'Link', 3)); await p.context().close();
  p = await open('#' + A, '?student=1'); ok('link with student=1', await shows(p, 'Link', 3)); await p.context().close();

  if (!size.hasTouch) return;
  p = await open(); await p.click('#bLib'); await p.evaluate(() => { window.TM = []; addEventListener('touchmove', e => setTimeout(() => TM.push(e.defaultPrevented)), { passive: true, capture: true }); });
  const cdp = await p.context().newCDPSession(p);
  const drag = async (sel, dy) => {
    const [x, y] = await p.evaluate(s => { TM = []; const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + Math.min(r.height / 2, 150)]; }, sel);
    const t = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await t('touchStart', y); for (let i = 1; i <= 8; i++) { await t('touchMove', y + dy * i / 8); await wait(16); } await t('touchEnd'); await wait(300);
    return p.evaluate(() => TM.length > 0 && TM.every(Boolean));
  };
  ok('drag on the title is stopped', await drag('#dlgT', 150)); ok('drag on a short list is stopped', await drag('#dlgB .songs', 150)); ok('drag on a button is stopped', await drag('#dlgB .lib button', 100));
  await p.evaluate(() => { for (let i = 0; i < 30; i++) __tab.db.songs.push({ ...__tab.db.songs[0], id: 'm' + i }); document.getElementById('dlgX').click(); document.getElementById('bLib').click(); }); await wait(200);
  await p.evaluate(() => { document.querySelector('#dlgB .songs').scrollTop = 0; });
  await drag('#dlgB .songs', -100); ok('a long list scrolls', await p.evaluate(() => document.querySelector('#dlgB .songs').scrollTop > 50));
  await p.evaluate(() => { document.querySelector('#dlgB .songs').scrollTop = 1e6; }); ok('the end of the list is stopped', await drag('#dlgB .songs', -100));
  await p.evaluate(() => { document.getElementById('dlgX').click(); for (let i = 0; i < 20; i++) __tab.song.bars.push(JSON.parse(JSON.stringify(__tab.song.bars[0]))); }); await p.click('#zIn'); await wait(500);
  await drag('#sheet', -200); ok('the tab itself scrolls with no dialog', await p.evaluate(() => document.getElementById('sheet').scrollTop > 100));
  ok('no errors ', !p.errs.length); await p.context().close();
}
(async () => { const b = await chromium.launch(); await Promise.all(Object.entries(SIZES).map(([n, s]) => run(b, n, s).catch(e => { bad++; console.log('FAIL', n, e.message.slice(0, 300)); }))); await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0); })();
