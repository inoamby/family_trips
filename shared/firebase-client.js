// Keep the caller's SDK version and app options. Firestore is intentionally
// lazy: each app decides when it can create its Firestore client.
export function createFirebaseClient({ initializeApp, getFirestore }, config, ...appOptions) {
  const app = initializeApp(config, ...appOptions);
  return { app, getDatabase: () => getFirestore(app) };
}
