// Private architecture proof. No Firebase config or live service is used here.
function usableIdentity(identity) {
  const email = typeof identity?.email === 'string' ? identity.email.trim().toLowerCase() : '';
  const uid = identity?.uid;
  if (typeof uid !== 'string' || !uid || !identity.emailVerified || identity.provider !== 'google.com' || !email || !/^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(email)) return null;
  return { uid, email };
}

export function createTripCloudLifecycle({ checklist, watchIdentity, watchMembership }) {
  let configured;
  let memberSession;
  let selectedTrip;
  let ready = false;

  function clearMember() {
    ready = false;
    const old = memberSession;
    memberSession = undefined;
    old?.stop?.();
    checklist.disconnect();
  }

  function selectTrip(id) {
    selectedTrip = id;
    if (ready) return checklist.connect(id, { allowed: true, serverVerified: true });
    checklist.disconnect();
    return false;
  }

  function configure(project) {
    const old = configured;
    configured = undefined;
    old?.stop?.();
    clearMember();
    if (!project) return;
    const scope = { project };
    configured = scope;
    const stop = watchIdentity(project, identity => {
      if (scope !== configured) return;
      clearMember();
      const viewer = usableIdentity(identity);
      if (!viewer) return;
      const session = { scope, viewer };
      memberSession = session;
      const stopMembership = watchMembership(project, viewer.email, (member, metadata) => {
        if (memberSession !== session) return;
        const verified = metadata?.fromCache === false && metadata?.hasPendingWrites === false;
        const owner = member?.role === 'owner' && member?.authUid === viewer.uid;
        const granted = member?.role === 'member' && member?.rvAccess === true;
        const canOpen = verified && member?.email === viewer.email && (owner || granted);
        if (canOpen === ready) return;
        ready = canOpen;
        if (ready) checklist.connect(selectedTrip, { allowed: true, serverVerified: true });
        else checklist.disconnect();
      }, () => {
        if (memberSession !== session) return;
        clearMember();
      });
      if (session === memberSession) session.stop = stopMembership;
      else stopMembership();
    });
    if (scope === configured) scope.stop = stop;
    else stop();
  }
  return { configure, selectTrip };
}
