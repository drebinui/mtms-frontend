import { routes } from '../constants/routes';
import { Spin } from 'antd';
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useSession } from '../hooks/useSession';
import { safeReturnPath } from '../shared/navigation/safe-return-path';

export function SessionLoading() {
  const { t } = useTranslation();
  return (
    <div className="session-loading" role="status">
      <Spin size="large" />
      <span>{t('loading')}</span>
    </div>
  );
}
export function ProtectedRoutes() {
  const { status, user } = useSession();
  const location = useLocation();
  if (status === 'bootstrapping' || status === 'loggingOut') return <SessionLoading />;
  if (user && (status === 'authenticated' || status === 'refreshing')) return <Outlet />;
  const returnTo = safeReturnPath(`${location.pathname}${location.search}${location.hash}`);
  return (
    <Navigate
      to={`${routes.login}${returnTo === routes.home ? '' : `?returnTo=${encodeURIComponent(returnTo)}`}`}
      replace
    />
  );
}
export function PublicRoutes() {
  const { status, user } = useSession();
  const [params] = useSearchParams();
  if (status === 'bootstrapping') return <SessionLoading />;
  if (user && (status === 'authenticated' || status === 'refreshing'))
    return <Navigate to={safeReturnPath(params.get('returnTo'))} replace />;
  return <Outlet />;
}
