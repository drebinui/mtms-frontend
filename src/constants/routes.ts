export const routes = {
  home: '/',
  login: '/login',
  signup: '/signup',
  forbidden: '/forbidden',
} as const;
export const navigation = [
  {
    path: routes.home,
    label: 'workspace',
    roles: ['super_admin', 'admin', 'dispatcher', 'customer'],
  },
] as const;
