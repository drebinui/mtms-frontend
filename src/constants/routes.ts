export const routes = {
  home: '/',
  login: '/login',
  signup: '/signup',
  forbidden: '/forbidden',
  locations: '/locations',
  carriers: '/carriers',
} as const;
export const navigation = [
  {
    path: routes.home,
    label: 'workspace',
    roles: ['super_admin', 'admin', 'dispatcher', 'customer'],
  },
  {
    path: routes.locations,
    label: 'catalog:locations.title',
    roles: ['super_admin', 'admin', 'dispatcher', 'customer'],
  },
  {
    path: routes.carriers,
    label: 'catalog:carriers.title',
    roles: ['super_admin', 'admin', 'dispatcher', 'customer'],
  },
] as const;
