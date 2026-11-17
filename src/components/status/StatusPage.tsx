import { Button, Result } from 'antd';
import { useTranslation } from 'react-i18next';
import { Brand } from '../../shared/ui/Brand';
import type { ReactNode } from 'react';
import { PageTitle } from '../../shared/ui/PageTitle';
export function StatusPage({
  kind,
  languageControl,
  onGoHome,
}: {
  kind: 'forbidden' | 'notFound' | 'error';
  languageControl: ReactNode;
  onGoHome: () => void;
}) {
  const { t } = useTranslation();
  const code = kind === 'forbidden' ? '403' : kind === 'notFound' ? '404' : '500';
  return (
    <div className="status-page">
      <header>
        <Brand />
        {languageControl}
      </header>
      <PageTitle title={t(`${kind}Title`)} />
      <Result
        status={code}
        title={t(`${kind}Title`)}
        subTitle={t(`${kind}Description`)}
        extra={
          <Button type="primary" onClick={onGoHome}>
            {t('goHome')}
          </Button>
        }
      />
    </div>
  );
}
