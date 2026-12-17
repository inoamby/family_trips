// From the repository root with Node 22 or later:
// npm install --prefix RV_August_2027/tests --no-save --package-lock=false playwright@1.66.0
// RV_August_2027/tests/node_modules/.bin/playwright install chromium
// node --test RV_August_2027/tests/browser-flows.test.mjs
// CHROME_BIN optionally selects a system Chromium.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import test from 'node:test';
import { chromium } from 'playwright';

const appPath = '/family_trips/RV_August_2027/';
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const fixtureId = 'fixture-existing-trip';
const missingId = 'fixture-new-trip';
const deniedId = 'fixture-denied-trip';
const firstGear = 'gear_0_0_A_0';
const externalScripts = {
  // Keep the Tailwind class semantics these flows depend on, without loading a
  // third-party CDN. This is a behavior suite, not a CSS or map-rendering test.
  tailwind: `
    window.tailwind = {};
    const style = document.createElement('style');
    style.textContent = '.hidden{display:none!important}.flex{display:flex}.flex-col{flex-direction:column}.translate-y-full{transform:translateY(100%)}.opacity-0{opacity:0}.pointer-events-none{pointer-events:none}.overflow-y-auto{overflow-y:auto}';
    document.head.appendChild(style);
  `,
  'firebase-app.js': `export const initializeApp = (config, ...options) => {
    (window.__fixtureFirebaseCalls ??= []).push(['app', config.projectId, options.length]);
    return { fixture: true };
  };`,
  'firebase-firestore.js': `
    const allowedIds = ${JSON.stringify([fixtureId, missingId, deniedId])};
    const fixtureState = { checklist: { [${JSON.stringify(firstGear)}]: true } };
    const instrument = window.__rvFixture = { subscriptions: [], stopped: [], writes: [] };
    export const getFirestore = app => {
      (window.__fixtureFirebaseCalls ??= []).push(['db', app.fixture]);
      return { app };
    };
    export function doc(db, collection, id) {
      if (!db.app.fixture || collection !== 'trips' || !allowedIds.includes(id)) throw new Error('Unexpected fixture document');
      return { collection, id };
    }
    export function onSnapshot(ref, callback, error) {
      let active = true;
      instrument.subscriptions.push(ref.id);
      queueMicrotask(() => {
        if (!active) return;
        if (ref.id === ${JSON.stringify(deniedId)}) {
          error(Object.assign(new Error('Synthetic denial'), { code: 'permission-denied' }));
        } else {
          instrument.lastDelivery = performance.now();
          callback({
            exists: () => ref.id === ${JSON.stringify(fixtureId)},
            data: () => structuredClone(fixtureState),
          });
        }
      });
      return () => { active = false; instrument.stopped.push(ref.id); };
    }
    export async function setDoc(ref, data, options) {
      instrument.writes.push({ ref, data: structuredClone(data), options });
    }
  `,
};

// The current app does not fetch or upload itinerary JSON. These fixture-only
// substitutions exercise its embedded array shape, not a user-facing loader.
const fixtureOption = (title, lat, lng, type) => ({
  title, lat, lng, type, desc: 'Synthetic activity', tags: ['Fixture'], wikiTopics: [],
  mapLink: 'https://example.test/activity',
  logistics: { travelTime: '10m', rvAccess: 'Fixture access', strollerOrCarrier: 'Fixture gear', packingList: ['Water'] },
  gfEats: [{ name: 'Fixture picnic', lat, lng, type: 'Picnic', note: 'Synthetic only', mapLink: 'https://example.test/food' }],
});
const day = (dayLabel, title, lat, lng, globalIndex) => ({
  dayLabel, globalIndex,
  optionA: fixtureOption(title, lat, lng, 'Nature'),
  optionB: fixtureOption(`${title} museum`, lat, lng, 'Action'),
});
const camp = (id, shortName, lat, lng, days) => ({
  id, shortName, title: `${shortName} fixture`, days,
  campSite: { name: `${shortName} campground`, lat, lng, mapLink: 'https://example.test/camp',
    hospital: { name: `${shortName} clinic`, address: '1 Fixture Way', mapLink: 'https://example.test/clinic' } },
});
const shortTrip = [camp('arctic', 'Tromsø', 69.65, 18.96, [day('First morning', 'Harbor walk', 69.65, 18.96, 0)])];
const longTrip = ['Kobe', 'Nara', 'Kyoto', 'Otsu', 'Kanazawa'].map((name, i) => {
  const days = [day(`Stage ${i + 1}`, `${name} morning`, 34.7 + i * 0.5, 135.2 + i * 0.3, i)];
  if (i === 4) days.push(day('Final afternoon', 'Garden visit', 36.57, 136.65, 5));
  return camp(`jp-${i}`, name, days[0].optionA.lat, days[0].optionA.lng, days);
});
const missingFields = structuredClone(shortTrip);
delete missingFields[0].campSite.hospital;
const tripFixtures = new Map([
  ['short-trip', shortTrip], ['long-trip', longTrip], ['missing-hospital', missingFields],
  ['unsupported-wrapper', { camps: shortTrip }], ['empty-trip', []],
]);
function htmlWithEmbeddedTrip(trip) {
  const begin = html.indexOf('        const tripData = [');
  const end = html.indexOf('        let state = {', begin);
  assert.ok(begin >= 0 && end > begin, 'Embedded itinerary boundary changed');
  const serialized = JSON.stringify(trip).replace(/</g, '\\u003c');
  return html.slice(0, begin) + `        const tripData = ${serialized};\n\n` + html.slice(end);
}

const plannerTitle = page => page.locator('#content-area h2').first();
const checklist = page => page.locator('#content-area button[data-itemkey]');
const readFixture = page => page.evaluate(() => window.__rvFixture);
const readState = page => page.evaluate(() => JSON.parse(localStorage.getItem('rv_app_state')));

function reportCoverage(t, entries, url) {
  const scripts = [...html.matchAll(/<script(?: type="module")?>(\n[^]*?)<\/script>/g)].map(match => match[1]);
  for (const [label, token] of [['Planner script', 'function renderContent()'], ['Firebase sync script', 'window.connectSync =']]) {
    const source = scripts.find(script => script.includes(token));
    const hit = new Map();
    for (const { functions } of entries.filter(entry => entry.url === url && entry.source === source)) {
      for (const { functionName, ranges: [extent] } of functions) {
        if (!functionName && extent.startOffset === 0 && extent.endOffset === source.length) continue;
        const key = `${extent.startOffset}:${extent.endOffset}`;
        hit.set(key, hit.get(key) || extent.count > 0);
      }
    }
    assert.ok(hit.size, `Expected V8 coverage for ${label}`);
    t.diagnostic(`${label}: ${[...hit.values()].filter(Boolean).length}/${hit.size} V8-reported function ranges executed, not whole-app or line coverage.`);
  }
}

test('RV browser baseline with no live external requests', { timeout: 40_000 }, async t => {
  const server = createServer((request, response) => {
    const target = new URL(request.url, 'http://localhost');
    if (request.method === 'GET' && target.pathname === '/family_trips/shared/firebase-client.js') {
      const shared = readFileSync(new URL('../../shared/firebase-client.js', import.meta.url));
      return response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' }).end(shared);
    }
    if (request.method === 'GET' && target.pathname === appPath + 'pwa.js') {
      return response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' })
        .end(readFileSync(new URL('../pwa.js', import.meta.url)));
    }
    if (request.method === 'GET' && target.pathname === appPath + 'styles.css') {
      return response.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' })
        .end(readFileSync(new URL('../styles.css', import.meta.url)));
    }
    if (request.method === 'GET' && target.pathname === appPath) {
      const fixture = target.searchParams.get('embedded-test-fixture');
      if (fixture && !tripFixtures.has(fixture)) return response.writeHead(404).end();
      return response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        .end(fixture ? htmlWithEmbeddedTrip(tripFixtures.get(fixture)) : html);
    }
    response.writeHead(404).end();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const url = origin + appPath;
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 680, height: 920 }, serviceWorkers: 'block' });
  // Preload only the cache-ready flag to bypass real weather and image sync.
  await context.addInitScript(() => {
    localStorage.setItem('rv_sync_completed', 'true');
    window.__rvFixtureWorkers = [];
    // Record the API contract; do not install a service worker in the fixture.
    Object.defineProperty(navigator.serviceWorker, 'register', { value: async url => {
      window.__rvFixtureWorkers.push(url);
      return {};
    } });
  });
  const fixtureRoute = route => {
    const target = new URL(route.request().url());
    if (target.origin === origin && route.request().method() === 'GET') return route.continue();
    if (target.hostname === 'cdn.tailwindcss.com') {
      return route.fulfill({ contentType: 'text/javascript', body: externalScripts.tailwind });
    }
    if (target.hostname === 'www.gstatic.com' && target.pathname.startsWith('/firebasejs/10.4.0/')) {
      const body = externalScripts[target.pathname.split('/').at(-1)];
      if (body) return route.fulfill({ contentType: 'text/javascript', body, headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    return route.abort();
  };
  await context.route('**/*', fixtureRoute);
  const page = await context.newPage();
  page.setDefaultTimeout(6_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const coverage = [];
  const startCoverage = () => page.coverage.startJSCoverage({ resetOnNavigation: false });
  async function reload() {
    coverage.push(...await page.coverage.stopJSCoverage());
    await startCoverage();
    await page.reload();
  }
  await startCoverage();
  await page.goto(url);
  await plannerTitle(page).waitFor();
  assert.deepEqual(await page.evaluate(() => window.__fixtureFirebaseCalls), [['app', 'euro-rv-planner', 0], ['db', true]]);

  await t.test('emits the existing install manifest and attempts service worker registration', async () => {
    await page.waitForFunction(() => window.__rvFixtureWorkers.length === 1);
    const pwa = await page.evaluate(async () => {
      const link = document.querySelector('link[rel="manifest"]');
      return { manifest: await (await fetch(link.href)).json(), worker: window.__rvFixtureWorkers[0],
        workerSource: await (await fetch(window.__rvFixtureWorkers[0])).text() };
    });
    assert.equal(pwa.manifest.name, "Euro RV '27 Planner");
    assert.equal(pwa.manifest.start_url, url);
    assert.equal(pwa.manifest.display, 'standalone');
    assert.deepEqual(pwa.manifest.icons.map(({ sizes, purpose }) => ({ sizes, purpose })), [{ sizes: '512x512', purpose: 'any maskable' }]);
    assert.ok(pwa.worker.startsWith(`blob:${origin}/`));
    assert.match(pwa.workerSource, /addEventListener\('fetch'/);
  });

  await t.test('the external app stylesheet loads at the Pages subpath and applies its layout rules', async () => {
    const style = await page.evaluate(url => {
      const sheet = [...document.styleSheets].find(candidate => candidate.href === url);
      return { rules: sheet?.cssRules.length ?? 0,
        maxWidth: getComputedStyle(document.querySelector('.app-container')).maxWidth,
        inactiveModalOpacity: getComputedStyle(document.querySelector('#flight-modal')).opacity };
    }, new URL('styles.css', url).href);
    assert.ok(style.rules > 0);
    assert.equal(style.maxWidth, '768px');
    assert.equal(style.inactiveModalOpacity, '0');
  });

  await t.test('planner changes camp, day and option and restores the selection after reload', async () => {
    const initialTitle = await plannerTitle(page).innerText();
    await page.locator('#camp-nav button').nth(1).click();
    await page.locator('#day-nav button').nth(1).click();
    const optionA = await plannerTitle(page).innerText();
    await page.locator('#toggle-B').click();
    const optionB = await plannerTitle(page).innerText();
    assert.notEqual(optionB, optionA);
    assert.notEqual(optionB, initialTitle);
    const state = await readState(page);
    assert.deepEqual([state.campIndex, state.dayIndex, state.option], [1, 1, 'B']);
    await reload();
    await plannerTitle(page).waitFor();
    assert.equal(await plannerTitle(page).innerText(), optionB);
  });

  await t.test('an offline checklist item is scoped to the selected plan and persists locally', async () => {
    const button = checklist(page).first();
    const key = await button.getAttribute('data-itemkey');
    await button.click();
    assert.match(await button.getAttribute('class'), /\bchecked-item\b/);
    await page.locator('#toggle-A').click();
    assert.notEqual(await checklist(page).first().getAttribute('data-itemkey'), key);
    assert.equal(await page.locator('#content-area .checked-item').count(), 0);
    await page.locator('#toggle-B').click();
    assert.equal((await readState(page)).checklist[key], true);
    await reload();
    await checklist(page).first().waitFor();
    assert.match(await checklist(page).first().getAttribute('class'), /\bchecked-item\b/);
    assert.deepEqual((await readFixture(page)).writes, []);
  });

  await t.test('travel hub opens and closes its Flights details', async () => {
    await page.locator('#nav-btn-hub').click();
    assert.equal(await page.locator('#tab-planner').isVisible(), false);
    await page.getByRole('button', { name: 'Flights', exact: true }).click();
    assert.match(await page.locator('#flight-modal').getAttribute('class'), /\bactive\b/);
    await page.locator('#flight-modal button[onclick*="forceCloseModal"]').click();
    assert.doesNotMatch(await page.locator('#flight-modal').getAttribute('class'), /\bactive\b/);
  });

  await t.test('partner sync rejects a blank ID, applies the incoming checklist and reconnects on reload', async () => {
    const connect = page.locator('#sync-connect-btn');
    await connect.click();
    await page.getByText('Please enter a valid Trip ID.', { exact: true }).waitFor();
    assert.deepEqual((await readFixture(page)).subscriptions, []);
    await page.locator('#trip-id-input').fill(`  ${fixtureId}  `);
    await connect.click();
    await page.getByText(`Connected to ${fixtureId}`, { exact: true }).waitFor();
    assert.deepEqual((await readFixture(page)).subscriptions, [fixtureId]);
    assert.deepEqual((await readFixture(page)).writes, []);
    await reload();
    await page.getByText(`Connected to ${fixtureId}`, { exact: true }).waitFor();
    assert.deepEqual((await readFixture(page)).subscriptions, [fixtureId]);
    assert.deepEqual((await readFixture(page)).writes, []);
    await page.locator('#nav-btn-planner').click();
    await page.locator('#camp-nav button').first().click();
    const item = checklist(page).first();
    assert.match(await item.getAttribute('class'), /\bchecked-item\b/);
    // Allow the app's documented 500 ms receiving lock to expire before a local edit.
    await page.waitForFunction(() => performance.now() - window.__rvFixture.lastDelivery > 500);
    const before = (await readFixture(page)).writes.length;
    await item.click();
    await item.click();
    assert.deepEqual((await readFixture(page)).writes.slice(before), [false, true].map(value => ({
      ref: { collection: 'trips', id: fixtureId },
      data: { checklist: { [firstGear]: value } },
      options: { merge: true },
    })));
  });

  await t.test('changing trips unsubscribes the old one; the new trip is seeded and refusal shows Retry', async () => {
    await page.locator('#nav-btn-hub').click();
    await page.locator('#trip-id-input').fill(missingId);
    await page.locator('#sync-connect-btn').click();
    await page.waitForFunction(id => window.__rvFixture.writes.some(write => write.ref.id === id), missingId);
    const fixture = await readFixture(page);
    assert.deepEqual(fixture.stopped, [fixtureId]);
    assert.deepEqual(fixture.writes.find(write => write.ref.id === missingId).data, { checklist: { [firstGear]: true } });
    await page.locator('#trip-id-input').fill(deniedId);
    await page.locator('#sync-connect-btn').click();
    await page.getByText('Connection failed. Check network or Database Rules.', { exact: true }).waitFor();
    assert.equal(await page.locator('#sync-connect-btn').innerText(), 'Retry');
    const denied = await readFixture(page);
    assert.deepEqual(denied.stopped, [fixtureId, missingId]);
    assert.equal(denied.writes.some(write => write.ref.id === deniedId), false);
  });

  assert.deepEqual(errors, []);
  coverage.push(...await page.coverage.stopJSCoverage());
  reportCoverage(t, coverage, url);
  await context.close();

  async function withEmbeddedFixture(key, run) {
    const isolated = await browser.newContext({ viewport: { width: 680, height: 920 }, serviceWorkers: 'block' });
    await isolated.addInitScript(() => localStorage.setItem('rv_sync_completed', 'true'));
    await isolated.route('**/*', fixtureRoute);
    const fixturePage = await isolated.newPage();
    fixturePage.setDefaultTimeout(6_000);
    const fixtureErrors = [];
    fixturePage.on('pageerror', error => fixtureErrors.push(error));
    try {
      const path = new URL(url);
      path.searchParams.set('embedded-test-fixture', key);
      await fixturePage.goto(path.href);
      await run(fixturePage, fixtureErrors);
    } finally {
      await isolated.close();
    }
  }

  await t.test('alternate embedded itineraries render one or five camps and different activities', async () => {
    await withEmbeddedFixture('short-trip', async (fixturePage, fixtureErrors) => {
      await plannerTitle(fixturePage).waitFor();
      assert.equal(await fixturePage.locator('#camp-nav button').count(), 1);
      assert.equal(await fixturePage.locator('#day-nav button').count(), 1);
      assert.match(await fixturePage.locator('#camp-site-banner').innerText(), /Tromsø campground/);
      assert.match(await plannerTitle(fixturePage).innerText(), /Harbor walk/);
      assert.match(await fixturePage.locator('#emergency-area').innerText(), /Tromsø clinic/);
      // This trip banner still comes from hardcoded markup, not the supplied shape.
      await fixturePage.getByText('Aug 14-28, 2027', { exact: true }).waitFor();
      assert.deepEqual(fixtureErrors, []);
    });
    await withEmbeddedFixture('long-trip', async (fixturePage, fixtureErrors) => {
      await plannerTitle(fixturePage).waitFor();
      assert.equal(await fixturePage.locator('#camp-nav button').count(), 5);
      await fixturePage.locator('#camp-nav button').last().click();
      assert.equal(await fixturePage.locator('#day-nav button').count(), 2);
      await fixturePage.locator('#day-nav button').last().click();
      await fixturePage.locator('#toggle-B').click();
      assert.match(await plannerTitle(fixturePage).innerText(), /Garden visit museum/);
      assert.deepEqual(fixtureErrors, []);
    });
  });

  await t.test('characterization: unsupported embedded shapes fail without a validation message', async () => {
    // These are existing failure modes. Replace this characterization with
    // graceful rejection checks when a separate validated JSON loader exists.
    for (const key of ['empty-trip', 'unsupported-wrapper', 'missing-hospital']) {
      await withEmbeddedFixture(key, async (fixturePage, fixtureErrors) => {
        assert.ok(fixtureErrors.some(error => error.name === 'TypeError'), `Expected current TypeError for ${key}`);
        assert.equal(await fixturePage.locator('input[type="file"]').count(), 0);
        assert.deepEqual((await readFixture(fixturePage)).writes, []);
      });
    }
  });
  await t.test('acceptance gap: load a separate user-supplied itinerary JSON', { todo: 'No itinerary file or user-facing JSON input path exists in the current app' });
});
