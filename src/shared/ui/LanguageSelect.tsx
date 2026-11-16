import { Select } from 'antd';
import { GlobalOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { languageNames, supportedLanguages } from '../i18n';
export function LanguageSelect({
  id = 'workspace-language',
  compact = false,
}: {
  id?: string;
  compact?: boolean;
}) {
  const { t, i18n } = useTranslation();
  return (
    <div className={`preference-control${compact ? ' compact' : ''}`}>
      <label className={compact ? 'visually-hidden' : ''} htmlFor={id}>
        {t('language')}
      </label>
      <Select
        id={id}
        aria-label={t('language')}
        value={i18n.resolvedLanguage ?? 'en'}
        suffixIcon={<GlobalOutlined aria-hidden="true" />}
        onChange={(value: string) => {
          void i18n.changeLanguage(value);
        }}
        options={supportedLanguages.map((value) => ({ value, label: languageNames[value] }))}
      />
    </div>
  );
}
