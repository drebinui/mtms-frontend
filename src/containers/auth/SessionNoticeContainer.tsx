import { useSession } from '../../hooks/useSession';
import { SessionNotice as SessionNoticeView } from '../../components/auth/SessionNotice';
export function SessionNotice() {
  const { status, error, manager } = useSession();
  if (status !== 'unavailable' && status !== 'signedOutPendingRevocation') return null;
  const pending = status === 'signedOutPendingRevocation';
  const uncertain = error?.code === 'SESSION_UNCERTAIN' || error?.code === 'SESSION_BLOCKED';
  const capability = error?.code === 'CAPABILITY_UNAVAILABLE';
  const description = capability
    ? 'capabilityDescription'
    : uncertain
      ? 'uncertainDescription'
      : pending
        ? 'pendingDescription'
        : 'unavailableDescription';
  return (
    <SessionNoticeView
      pending={pending}
      uncertain={uncertain}
      capability={capability}
      description={description}
      unconfirmed={error?.code === 'REVOCATION_UNCONFIRMED'}
      onRetry={() => (pending ? manager.logout() : manager.retrySession())}
    />
  );
}
