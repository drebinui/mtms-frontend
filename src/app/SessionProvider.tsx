import { useEffect, type ReactNode } from 'react';
import type { SessionManager } from '../services/sessionService';
import { SessionContext } from './sessionContext';

export function SessionProvider({
  manager,
  children,
}: {
  manager: SessionManager;
  children: ReactNode;
}) {
  useEffect(() => {
    void manager.bootstrap();
    let previousVisibility = document.visibilityState;
    const onVisibilityChange = () => {
      const wasHidden = previousVisibility === 'hidden';
      previousVisibility = document.visibilityState;
      if (wasHidden && previousVisibility === 'visible') {
        void manager.reconcile();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [manager]);
  return <SessionContext.Provider value={manager}>{children}</SessionContext.Provider>;
}
