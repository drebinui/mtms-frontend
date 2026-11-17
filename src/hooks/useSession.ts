import { useContext, useSyncExternalStore } from 'react';
import { SessionContext } from '../app/sessionContext';
export function useSession() {
  const manager = useContext(SessionContext);
  if (!manager) throw new Error('SessionProvider is required.');
  const snapshot = useSyncExternalStore(
    manager.subscribe,
    manager.getSnapshot,
    manager.getSnapshot,
  );
  return { ...snapshot, manager };
}
