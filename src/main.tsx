import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { createQueryClient } from './queries/queryClient';
import { AppProviders } from './app/providers';
import { createAppRouter } from './app/router';
import { createAuthApi } from './services/authService';
import { createHttpClient, createPublicHttp } from './services/apiService';
import { createLocationsService } from './services/locationsService';
import { createCarriersService } from './services/carriersService';
import { createShipmentsService } from './services/shipmentsService';
import { createUsersService } from './services/usersService';
import { createLegsService } from './services/legsService';
import { SessionManager } from './services/sessionService';
import { BrowserCoordinator } from './services/sessionCoordinator';
import { ShipmentRealtime } from './realtime/shipmentRealtime';
import { createShipmentSocket } from './realtime/socket';
import { synchronizeShipmentQueries } from './queries/shipmentRealtimeQueries';

const queryClient = createQueryClient();
const manager = new SessionManager({
  api: createAuthApi(createPublicHttp()),
  coordinator: new BrowserCoordinator(),
  onReset: () => {
    void queryClient.cancelQueries();
    queryClient.clear();
  },
});
const realtime = new ShipmentRealtime({
  session: manager,
  createSocket: createShipmentSocket,
  synchronize: (id, changes, generation) =>
    synchronizeShipmentQueries(queryClient, manager, id, changes, generation),
});
const router = createAppRouter();
const http = createHttpClient(manager);
const catalogs = { locations: createLocationsService(http), carriers: createCarriersService(http) };
const shipments = createShipmentsService(http);
const legs = createLegsService(http);
const users = createUsersService(http);
const element = document.getElementById('root');
if (!element) throw new Error('Application root is missing.');
createRoot(element).render(
  <StrictMode>
    <AppProviders
      manager={manager}
      queryClient={queryClient}
      catalogs={catalogs}
      shipments={shipments}
      legs={legs}
      users={users}
      realtime={realtime}
    >
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
);
