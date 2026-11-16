import { Button, Result } from 'antd';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Brand } from '../../shared/ui/Brand';
import { LanguageSelect } from '../../shared/ui/LanguageSelect';
import { PageTitle } from '../../shared/ui/PageTitle';
export function StatusPage({ kind }: { kind: 'forbidden' | 'notFound' | 'error' }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const code = kind === 'forbidden' ? '403' : kind === 'notFound' ? '404' : '500';
  return (
    <div className="status-page">
      <header>
        <Brand />
        <LanguageSelect id="status-language" compact />
      </header>
      <PageTitle title={t(`${kind}Title`)} />
      <Result
        status={code}
        title={t(`${kind}Title`)}
        subTitle={t(`${kind}Description`)}
        extra={
          <Button
            type="primary"
            onClick={() => {
              void navigate('/');
            }}
          >
            {t('goHome')}
          </Button>
        }
      />
    </div>
  );
}
