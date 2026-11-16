import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
export function PageTitle({ title }: { title: string }) {
  const { t } = useTranslation();
  useEffect(() => {
    document.title = `${title} · ${t('brand')}`;
  }, [title, t]);
  return null;
}
