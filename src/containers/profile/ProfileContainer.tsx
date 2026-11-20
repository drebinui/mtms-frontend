import { useSession } from '../../hooks/useSession';
import { ProfileView } from '../../components/profile/ProfileView';
export default function ProfileContainer() {
  const { user, status, error, manager } = useSession();
  return user ? (
    <ProfileView
      user={user}
      busy={status === 'loggingOut'}
      error={error}
      onLogout={manager.logout}
    />
  ) : null;
}
