import { Select } from 'antd';
import { GlobalOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { languageNames, supportedLanguages } from '../../constants/preferences';
export function LanguageSelect({
  id = 'workspace-language',
  compact = false,
  value,
  onChange,
}: {
  id?: string;
  compact?: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className={`preference-control${compact ? ' compact' : ''}`}>
      <label className={compact ? 'visually-hidden' : ''} htmlFor={id}>
        {t('language')}
      </label>
      <Select
        id={id}
        aria-label={t('language')}
        value={value}
        suffixIcon={<GlobalOutlined aria-hidden="true" />}
        onChange={onChange}
        options={supportedLanguages.map((value) => ({ value, label: languageNames[value] }))}
      />
    </div>
  );
}
