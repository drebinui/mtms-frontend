import { useTranslation } from 'react-i18next';
export function Brand({ inverse = false }: { inverse?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className={`brand${inverse ? ' brand-inverse' : ''}`}>
      <span className="brand-mark" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span>
        {t('brand')}
        <span className="brand-dot">.</span>
      </span>
    </div>
  );
}
