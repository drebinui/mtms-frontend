import { useMemo, useState, type ReactNode } from 'react';
import { initialZone, timeZoneOptions, timeZonePreferenceKey, TimeZoneContext } from './time-zone';

export function TimeZoneProvider({ children }: { children: ReactNode }) {
  const [timeZone, setZone] = useState(initialZone);
  const value = useMemo(
    () => ({
      timeZone,
      setTimeZone: (zone: string) => {
        if (!timeZoneOptions.some(({ value: allowed }) => allowed === zone)) return;
        setZone(zone);
        try {
          localStorage.setItem(timeZonePreferenceKey, zone);
        } catch {
          /* Preferences are optional. */
        }
      },
    }),
    [timeZone],
  );
  return <TimeZoneContext.Provider value={value}>{children}</TimeZoneContext.Provider>;
}
