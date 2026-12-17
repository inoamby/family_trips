import assert from 'node:assert/strict';
import test from 'node:test';
import { createFirebaseClient } from './firebase-client.js';

test('forwards the original config and app options and calls Firestore only when requested', () => {
  const config = { projectId: 'fixture' };
  const app = { name: 'fixture-app' };
  const calls = [];
  const sdk = {
    initializeApp: (...args) => { calls.push(['initialize', ...args]); return app; },
    getFirestore: (...args) => { calls.push(['database', ...args]); return {}; },
  };
  const named = createFirebaseClient(sdk, config, app.name);
  assert.equal(named.app, app);
  assert.equal(calls[0][1], config);
  assert.deepEqual(calls, [['initialize', config, app.name]]);
  named.getDatabase();
  named.getDatabase();
  const defaultClient = createFirebaseClient(sdk, config);
  assert.equal(defaultClient.app, app);
  assert.deepEqual(calls, [['initialize', config, app.name], ['database', app], ['database', app], ['initialize', config]]);
});
