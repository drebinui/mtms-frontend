import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import dayjsConfig from 'rc-picker/lib/generate/dayjs';
import type { Dayjs } from 'dayjs';
dayjs.extend(utc);
dayjs.extend(customParseFormat);
/** All picker entry points must use UTC, including manual input during local DST gaps. */
export const utcPickerConfig: typeof dayjsConfig = {
  ...dayjsConfig,
  getNow: () => dayjs.utc(),
  getFixedDate: (value) => dayjs.utc(value),
  locale: {
    ...dayjsConfig.locale,
    parse: (_locale, text, formats) => {
      for (const format of formats) {
        const value = dayjs.utc(text, format, true);
        if (value.isValid()) return value;
      }
      return null;
    },
  },
};
export const utcInputFormat = 'YYYY-MM-DD HH:mm:ss';
export function utcPickerValue(value?: string | null): Dayjs | null {
  return value ? dayjs.utc(value) : null;
}
/** Interpret the chosen wall-clock fields as UTC, independent of the browser's zone/DST. */
export function utcInputValue(value: Dayjs | null): string | null {
  return value?.isValid() ? value.format('YYYY-MM-DDTHH:mm:ss.SSS') + 'Z' : null;
}
