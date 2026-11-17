import type { User } from '../../interfaces/api';
import { navigation } from '../../constants/routes';
export function navigationFor(user: User | null) {
  return user
    ? navigation.filter(({ roles }) => (roles as readonly User['role'][]).includes(user.role))
    : [];
}
