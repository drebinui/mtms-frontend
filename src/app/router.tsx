import { createBrowserRouter } from 'react-router';
import { ProtectedRoutes, PublicRoutes, SessionLoading } from './RouteGuards';
import { StatusPage } from './pages/StatusPage';

export function createAppRouter() {
  return createBrowserRouter([
    {
      HydrateFallback: SessionLoading,
      errorElement: <StatusPage kind="error" />,
      children: [
        {
          element: <PublicRoutes />,
          children: [
            {
              lazy: async () => ({ Component: (await import('./layouts/AuthLayout')).default }),
              children: [
                {
                  path: '/login',
                  lazy: async () => ({
                    Component: (await import('../modules/auth/pages/LoginPage')).default,
                  }),
                },
                {
                  path: '/signup',
                  lazy: async () => ({
                    Component: (await import('../modules/auth/pages/SignupPage')).default,
                  }),
                },
              ],
            },
          ],
        },
        {
          element: <ProtectedRoutes />,
          children: [
            {
              lazy: async () => ({ Component: (await import('./layouts/AppLayout')).default }),
              children: [
                {
                  path: '/',
                  lazy: async () => ({
                    Component: (await import('./pages/WorkspacePage')).default,
                  }),
                },
              ],
            },
            { path: '/forbidden', element: <StatusPage kind="forbidden" /> },
          ],
        },
        { path: '*', element: <StatusPage kind="notFound" /> },
      ],
    },
  ]);
}
