import { useEffect, type ReactNode } from 'react';
import { App as AntApp, ConfigProvider } from 'antd';
import enUS from 'antd/locale/en_US';
import deDE from 'antd/locale/de_DE';
import esES from 'antd/locale/es_ES';
import ruRU from 'antd/locale/ru_RU';
import dayjs from 'dayjs';
import 'dayjs/locale/de';
import 'dayjs/locale/es';
import 'dayjs/locale/ru';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { SessionProvider } from './SessionProvider';
import type { SessionManager } from '../services/sessionService';
import i18n from '../shared/i18n/index';
import type { Language } from '../interfaces/preferences';
import { TimeZoneProvider } from '../shared/dates/TimeZoneProvider';
import { mtmsTheme } from '../shared/theme/tokens';
import { CatalogContext } from './catalogContext';
import type { CatalogServices } from '../interfaces/catalog';
import type { ShipmentsService } from '../interfaces/shipments';
import { ShipmentsContext } from './shipmentsContext';
import { LegsContext } from './legsContext';
import type { LegsService } from '../interfaces/operations';
import { RealtimeProvider } from './RealtimeProvider';
import type { ShipmentRealtime } from '../realtime/shipmentRealtime';
import { UsersContext } from './usersContext';
import type { UsersService } from '../interfaces/users';
import '../shared/theme/global.css';

const antLocales = { en: enUS, de: deDE, es: esES, ru: ruRU };
function ThemeProvider({ children }: { children: ReactNode }) {
  const { i18n: translation } = useTranslation();
  const language = (translation.resolvedLanguage ?? 'en') as Language;
  useEffect(() => {
    dayjs.locale(language);
  }, [language]);
  return (
    <ConfigProvider locale={antLocales[language] ?? enUS} theme={mtmsTheme}>
      <AntApp>{children}</AntApp>
    </ConfigProvider>
  );
}
export function AppProviders({
  children,
  manager,
  queryClient,
  catalogs,
  shipments,
  legs,
  realtime,
  users,
}: {
  children: ReactNode;
  manager: SessionManager;
  queryClient: QueryClient;
  catalogs: CatalogServices;
  shipments: ShipmentsService;
  legs: LegsService;
  realtime: ShipmentRealtime;
  users: UsersService;
}) {
  return (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <TimeZoneProvider>
          <QueryClientProvider client={queryClient}>
            <CatalogContext.Provider value={catalogs}>
              <ShipmentsContext.Provider value={shipments}>
                <LegsContext.Provider value={legs}>
                  <SessionProvider manager={manager}>
                    <UsersContext.Provider value={users}>
                      <RealtimeProvider realtime={realtime}>{children}</RealtimeProvider>
                    </UsersContext.Provider>
                  </SessionProvider>
                </LegsContext.Provider>
              </ShipmentsContext.Provider>
            </CatalogContext.Provider>
          </QueryClientProvider>
        </TimeZoneProvider>
      </ThemeProvider>
    </I18nextProvider>
  );
}
