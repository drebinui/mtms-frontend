export const routes = {
  home: '/',
  users: '/users',
  profile: '/profile',
  login: '/login',
  signup: '/signup',
  forbidden: '/forbidden',
  locations: '/locations',
  carriers: '/carriers',
  shipments: '/shipments',
  newShipment: '/shipments/new',
  shipmentDetail: '/shipments/:id',
} as const;
export const shipmentPath = (id: string) => `${routes.shipments}/${encodeURIComponent(id)}`;
export const navigation = [
  {
    path: routes.home,
    label: 'workspace',
    roles: ['super_admin', 'admin', 'dispatcher', 'customer'],
  },
  {
    path: routes.shipments,
    label: 'shipments:title',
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
  { path: routes.users, label: 'users:title', roles: ['super_admin', 'admin'] },
  {
    path: routes.profile,
    label: 'users:profileTitle',
    roles: ['super_admin', 'admin', 'dispatcher', 'customer'],
  },
] as const;
