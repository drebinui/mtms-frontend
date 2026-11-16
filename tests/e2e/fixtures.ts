/** Synthetic credentials used only inside a newly created disposable E2E database. */
export const fixturePassword = 'Frontend E2E synthetic password only';

export const fixtureOrganizations = {
  north: '11111111-1111-4111-8111-111111111111',
  south: '22222222-2222-4222-8222-222222222222',
} as const;

export const fixtureAccounts = [
  {
    email: 'global@frontend-e2e.test',
    firstName: 'Global',
    lastName: 'Operator',
    role: 'super_admin',
    organization: 'north',
  },
  {
    email: 'admin@frontend-e2e.test',
    firstName: 'Company',
    lastName: 'Administrator',
    role: 'admin',
    organization: 'north',
  },
  {
    email: 'dispatcher@frontend-e2e.test',
    firstName: 'Road',
    lastName: 'Dispatcher',
    role: 'dispatcher',
    organization: 'north',
  },
  {
    email: 'customer@frontend-e2e.test',
    firstName: 'ReadOnly',
    lastName: 'Customer',
    role: 'customer',
    organization: 'south',
  },
] as const;
