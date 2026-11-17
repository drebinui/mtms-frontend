import { Select } from 'antd';
import { useTranslation } from 'react-i18next';
import { timeZoneOptions } from '../../constants/preferences';
export function TimeZoneSelect({
  timeZone,
  setTimeZone,
}: {
  timeZone: string;
  setTimeZone: (zone: string) => void;
}) {
  const { t } = useTranslation();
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
