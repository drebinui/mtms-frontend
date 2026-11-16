import { useEffect, type ReactNode } from 'react';
import type { SessionManager } from './manager';
import { SessionContext } from './session-context';

export function SessionProvider({
  manager,
  children,
}: {
  manager: SessionManager;
  children: ReactNode;
}) {
  useEffect(() => {
    void manager.bootstrap();
    const onFocus = () => {
      if (document.visibilityState === 'visible') void manager.reconcile();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [manager]);
  return <SessionContext.Provider value={manager}>{children}</SessionContext.Provider>;
}
