import { Outlet, useLocation } from 'react-router';
import { useSession } from '../../hooks/useSession';
import { navigationFor } from '../../shared/navigation/navigation';
import { LanguageSelectContainer } from '../preferences/LanguageSelectContainer';
import AppLayout from '../../components/layout/AppLayout';
import { routes } from '../../constants/routes';
export default function AppLayoutContainer() {
  const { user, status, manager } = useSession();
  const { pathname } = useLocation();
  if (!user) return null;
  const items = navigationFor(user);
  const selectedPath =
    items.find(
      ({ path }) => path !== routes.home && (pathname === path || pathname.startsWith(path + '/')),
    )?.path ?? pathname;
  return (
    <AppLayout
      user={user}
      status={status}
      pathname={selectedPath}
      navigation={items}
      onLogout={manager.logout}
      languageControl={<LanguageSelectContainer id="header-language" compact />}
    >
      <Outlet key={user.id + ':' + user.organizationId + ':' + user.role} />
    </AppLayout>
  );
}
