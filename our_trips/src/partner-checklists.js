const ITEM_KEY = /^gear_(?:\d+_){2}[ABC]_\d+$/;
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function checklistPath(tripName) {
  if (typeof tripName !== 'string' || tripName.length > 80 || !NAME.test(tripName)) return null;
  return ['rv_trip_checklists', tripName];
}

function validChecklist(checklist) {
  return Object.fromEntries(Object.entries(checklist || {}).filter(([key, value]) => ITEM_KEY.test(key) && typeof value === 'boolean'));
}

export function createPartnerChecklists({ listen, write, render, status }) {
  let active;
  function disconnect() {
    const old = active;
    active = undefined;
    old?.unsubscribe?.();
    render({}, false);
  }

  function connect(tripName, access) {
    disconnect();
    const path = checklistPath(tripName);
    if (!path || access?.allowed !== true || access?.serverVerified !== true) return false;
    const session = { path, ready: false, pending: false, sequence: 0 };
    active = session;
    status('connecting');
    const unsubscribe = listen(path, (checklist, metadata) => {
      if (active !== session) return;
      if (metadata?.fromCache || metadata?.hasPendingWrites) {
        if (metadata?.fromCache) {
          session.ready = false;
          render({}, false);
          status('unavailable');
        }
        return;
      }
      session.sequence++;
      session.checklist = validChecklist(checklist);
      session.ready = true;
      render(session.checklist, !session.pending);
      status(session.pending ? 'saving' : 'connected');
    }, () => {
      if (active !== session) return;
      disconnect();
      status('failed');
    });
    if (active === session) session.unsubscribe = unsubscribe;
    else unsubscribe();
    return true;
  }

  async function toggle(key) {
    const session = active;
    if (!session?.ready || session.pending || !ITEM_KEY.test(key)) return false;
    const checked = !session.checklist[key];
    const before = session.sequence;
    session.pending = true;
    render(session.checklist, false);
    status('saving');
    try {
      await write(session.path, { checklist: { [key]: checked } });
    } catch (_) {
      if (active !== session) return false;
      session.pending = false;
      render(session.checklist, session.ready);
      status('write-failed');
      return false;
    }
    if (active !== session) return false;
    session.pending = false;
    if (session.ready) {
      if (before === session.sequence) session.checklist[key] = checked;
      render(session.checklist, true);
      status('saved');
    }
    return true;
  }
  return { connect, disconnect, toggle };
}
