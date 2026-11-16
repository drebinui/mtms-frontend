import { createContext, useContext } from 'react';

export const timeZoneOptions = [
  { value: 'UTC', label: 'UTC' },
  { value: 'Europe/Chisinau', label: 'chisinau' },
  { value: 'Europe/Berlin', label: 'berlin' },
  { value: 'Europe/Madrid', label: 'madrid' },
  { value: 'America/New_York', label: 'newYork' },
] as const;
export const timeZonePreferenceKey = 'mtms.timeZone';
export function initialZone(): string {
  try {
    const stored = localStorage.getItem(timeZonePreferenceKey);
    return timeZoneOptions.find(({ value }) => value === stored)?.value ?? 'UTC';
  } catch {
    return 'UTC';
  }
}
export const TimeZoneContext = createContext({
  timeZone: 'UTC',
  setTimeZone: (_zone: string) => {},
});
export function useTimeZone() {
  return useContext(TimeZoneContext);
}
export function formatInstant(
  value: string | number | Date,
  language: string,
  timeZone: string,
): string {
  return new Intl.DateTimeFormat(language, {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}
