import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { QueryClient } from '@tanstack/react-query';
import { AppProviders } from './app/providers';
import { createAppRouter } from './app/router';
import { createAuthApi } from './api/auth-api';
import { createPublicHttp } from './api/public-http';
import { SessionManager, BrowserCoordinator } from './modules/auth/session';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 30000 }, mutations: { retry: false } },
});
const manager = new SessionManager({
  api: createAuthApi(createPublicHttp()),
  coordinator: new BrowserCoordinator(),
  onReset: () => {
    void queryClient.cancelQueries();
    queryClient.clear();
  },
});
const router = createAppRouter();
const element = document.getElementById('root');
if (!element) throw new Error('Application root is missing.');
createRoot(element).render(
  <StrictMode>
    <AppProviders manager={manager} queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
);
