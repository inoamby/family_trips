import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { loadManifest, loadTrip, safeHttpsUrl, validateManifest, validateTrip } from '../src/itineraries.js';

const manifest = JSON.parse(readFileSync(new URL('../trips/index.json', import.meta.url), 'utf8'));
const legacyId = manifest.defaultTripId;
const legacyTrip = JSON.parse(readFileSync(new URL(`../trips/${legacyId}.json`, import.meta.url), 'utf8'));
const visit = 'https://example.test/family_trips/RV_August_2027/?trip=euro-rv-2027';

test('keeps a valid published index and the complete original itinerary', () => {
  assert.equal(validateManifest(manifest), manifest);
  for (const { id } of manifest.trips) {
    const data = JSON.parse(readFileSync(new URL(`../trips/${id}.json`, import.meta.url), 'utf8'));
    assert.equal(validateTrip(data, id), data);
  }
  assert.deepEqual(legacyTrip.camps.map(camp => camp.days.length), [3, 4, 4, 3]);
});

test('only reads files for listed safe IDs and resolves under the Pages subpath', async () => {
  const seen = [];
  const fetchFile = async url => {
    seen.push(url.href);
    return { ok: true, json: async () => url.pathname.endsWith('/index.json') ? manifest : legacyTrip };
  };
  assert.equal(await loadManifest(visit, fetchFile), manifest);
  assert.equal(await loadTrip(visit, manifest, legacyId, fetchFile), legacyTrip);
  await assert.rejects(loadTrip(visit, manifest, 'unlisted-trip', fetchFile), /not found/);
  assert.deepEqual(seen, [
    'https://example.test/family_trips/RV_August_2027/trips/index.json',
    'https://example.test/family_trips/RV_August_2027/trips/euro-rv-2027.json',
  ]);
  await assert.rejects(loadManifest(visit, async () => ({ ok: false, status: 404 })), /HTTP 404/);
});

test('rejects inconsistent IDs, duplicate camp IDs and incompatible option shapes', () => {
  const edited = structuredClone(legacyTrip);
  edited.camps[1].id = edited.camps[0].id;
  assert.throws(() => validateTrip(edited, legacyId), /camps\[1\]\.id/);
  assert.throws(() => validateTrip(legacyTrip, 'different-trip'), /version\/id/);
  assert.throws(() => validateManifest({ ...manifest, trips: [manifest.trips[0], manifest.trips[0]] }), /trip index ID/);
  assert.throws(() => validateManifest({ ...manifest, defaultTripId: 'unavailable' }), /default trip/);
  assert.throws(() => validateManifest({ ...manifest, trips: [{ id: '../different', label: 'Different' }] }), /trip index ID/);
  const invalid = structuredClone(legacyTrip);
  invalid.camps[0].days[0].optionA.lat = 91;
  assert.throws(() => validateTrip(invalid, legacyId), /optionA\.lat/);
});

test('accepts missing optional travel details and only allows credential-free HTTPS links', () => {
  for (const value of ['http://example.test/', '/relative/path', 'https://user:pass@example.test/']) assert.equal(safeHttpsUrl(value), null);
  assert.equal(safeHttpsUrl('https://example.test'), 'https://example.test/');
  const plain = structuredClone(legacyTrip);
  delete plain.flight;
  delete plain.rental;
  delete plain.emergency;
  delete plain.camps[0].campSite.hospital;
  assert.equal(validateTrip(plain, legacyId), plain);
  const invalidPhone = { ...legacyTrip, emergency: { ...legacyTrip.emergency, phone: 'not-a-phone' } };
  assert.throws(() => validateTrip(invalidPhone, legacyId), /emergency\.phone/);
  plain.camps[0].campSite.mapLink = 'http://example.test/camp';
  assert.throws(() => validateTrip(plain, legacyId), /campSite\.mapLink/);
});
