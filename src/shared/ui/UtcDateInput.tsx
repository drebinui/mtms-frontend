import { DatePicker } from 'antd';
import { useTranslation } from 'react-i18next';
import { utcInputFormat, utcInputValue, utcPickerValue, utcPickerConfig } from '../dates/utc';
import { formatInstant } from '../dates/time-zone';
interface Props {
  id?: string;
  value?: string | null;
  onChange?: (value: string | null) => void;
  disabled?: boolean;
  timeZone: string;
}
const UtcPicker = DatePicker.generatePicker(utcPickerConfig);
export function UtcDateInput({ id, value, onChange, disabled, timeZone }: Props) {
  const { t, i18n } = useTranslation();
  return (
    <div
      className="utc-date-input"
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.preventDefault();
      }}
    >
      <UtcPicker
        id={id}
        value={utcPickerValue(value)}
        getPopupContainer={(trigger) => trigger.parentElement ?? trigger}
        showTime
        format={utcInputFormat}
        disabled={disabled}
        onChange={(next) => onChange?.(utcInputValue(next))}
        placeholder={t('utcDatePlaceholder')}
      />
      <small>
        {t('utcDateEntry')}
        {value && Number.isFinite(Date.parse(value))
          ? ` · ${formatInstant(value, i18n.language, timeZone)} (${timeZone})`
          : ''}
      </small>
    </div>
  );
}
