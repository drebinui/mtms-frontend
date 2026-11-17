import { useTranslation } from 'react-i18next';
import { LanguageSelect } from '../../shared/ui/LanguageSelect';
export function LanguageSelectContainer(props: { id?: string; compact?: boolean }) {
  const { i18n } = useTranslation();
  return (
    <LanguageSelect
      {...props}
      value={i18n.resolvedLanguage ?? 'en'}
      onChange={(value) => {
        void i18n.changeLanguage(value);
      }}
    />
  );
}
