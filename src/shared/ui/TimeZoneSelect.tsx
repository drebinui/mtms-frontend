import { Select } from 'antd';
import { useTranslation } from 'react-i18next';
import { timeZoneOptions, useTimeZone } from '../dates/time-zone';
export function TimeZoneSelect() {
  const { t } = useTranslation();
  const { timeZone, setTimeZone } = useTimeZone();
  return (
    <div className="preference-control">
      <label htmlFor="workspace-time-zone">{t('timeZone')}</label>
      <Select
        id="workspace-time-zone"
        aria-label={t('timeZone')}
        value={timeZone}
        onChange={setTimeZone}
        options={timeZoneOptions.map(({ value, label }) => ({
          value,
          label: value === 'UTC' ? 'UTC' : `${t(`zones.${label}`)} · ${value}`,
        }))}
      />
    </div>
  );
}
