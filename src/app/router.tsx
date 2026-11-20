import { routes } from '../constants/routes';
import { createBrowserRouter } from 'react-router';
import { ProtectedRoutes, PublicRoutes, SessionLoading } from './RouteGuards';
import { StatusContainer } from '../containers/status/StatusContainer';

export function createAppRouter() {
  return createBrowserRouter([
    {
      HydrateFallback: SessionLoading,
      errorElement: <StatusContainer kind="error" />,
      children: [
        {
          element: <PublicRoutes />,
          children: [
            {
              lazy: async () => ({
                Component: (await import('../containers/layout/AuthLayoutContainer')).default,
              }),
              children: [
                {
                  path: routes.login,
                  lazy: async () => ({
                    Component: (await import('../containers/auth/LoginContainer')).default,
                  }),
                },
                {
                  path: routes.signup,
                  lazy: async () => ({
                    Component: (await import('../containers/auth/SignupContainer')).default,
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
              lazy: async () => ({
                Component: (await import('../containers/layout/AppLayoutContainer')).default,
              }),
              children: [
                {
                  path: routes.users,
                  lazy: async () => ({
                    Component: (await import('../containers/users/UsersContainer')).default,
                  }),
                },
                {
                  path: routes.profile,
                  lazy: async () => ({
                    Component: (await import('../containers/profile/ProfileContainer')).default,
                  }),
                },
                {
                  path: routes.home,
                  lazy: async () => ({
                    Component: (await import('../containers/workspace/WorkspaceContainer')).default,
                  }),
                },
                {
                  path: routes.locations,
                  lazy: async () => ({
                    Component: (await import('../containers/catalog/LocationsContainer')).default,
                  }),
                },
                {
                  path: routes.carriers,
                  lazy: async () => ({
                    Component: (await import('../containers/catalog/CarriersContainer')).default,
                  }),
                },
                {
                  path: routes.shipments,
                  lazy: async () => ({
                    Component: (await import('../containers/shipments/ShipmentListContainer'))
                      .default,
                  }),
                },
                {
                  path: routes.newShipment,
                  lazy: async () => ({
                    Component: (await import('../containers/shipments/ShipmentCreateContainer'))
                      .default,
                  }),
                },
                {
                  path: routes.shipmentDetail,
                  lazy: async () => ({
                    Component: (await import('../containers/shipments/ShipmentDetailContainer'))
                      .default,
                  }),
                },
              ],
            },
            {
              path: routes.forbidden,
              element: <StatusContainer kind="forbidden" />,
            },
          ],
        },
        {
          path: '*',
          element: <StatusContainer kind="notFound" />,
        },
      ],
    },
  ]);
}
