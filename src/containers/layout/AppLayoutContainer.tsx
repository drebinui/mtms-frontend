import { Outlet, useLocation } from 'react-router';
import { useSession } from '../../hooks/useSession';
import { navigationFor } from '../../shared/navigation/navigation';
import { LanguageSelectContainer } from '../preferences/LanguageSelectContainer';
import AppLayout from '../../components/layout/AppLayout';
export default function AppLayoutContainer() {
  const { user, status, manager } = useSession();
  const { pathname } = useLocation();
  if (!user) return null;
  return (
    <AppLayout
      user={user}
      status={status}
      pathname={pathname}
      navigation={navigationFor(user)}
      onLogout={manager.logout}
      languageControl={<LanguageSelectContainer id="header-language" compact />}
    >
      <Outlet key={user.id + ':' + user.organizationId + ':' + user.role} />
    </AppLayout>
  );
}
