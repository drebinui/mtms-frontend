import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { createQueryClient } from './queries/queryClient';
import { AppProviders } from './app/providers';
import { createAppRouter } from './app/router';
import { createAuthApi } from './services/authService';
import { createPublicHttp } from './services/apiService';
import { SessionManager } from './services/sessionService';
import { BrowserCoordinator } from './services/sessionCoordinator';

const queryClient = createQueryClient();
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
