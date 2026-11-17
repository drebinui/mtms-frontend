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
}: {
  children: ReactNode;
  manager: SessionManager;
  queryClient: QueryClient;
}) {
  return (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <TimeZoneProvider>
          <QueryClientProvider client={queryClient}>
            <SessionProvider manager={manager}>{children}</SessionProvider>
          </QueryClientProvider>
        </TimeZoneProvider>
      </ThemeProvider>
    </I18nextProvider>
  );
}
