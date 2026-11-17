import type { ReactNode } from 'react';
import { CarOutlined, SendOutlined, EnvironmentOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { Brand } from '../../shared/ui/Brand';

export default function AuthLayout({
  children,
  languageControl,
}: {
  children: ReactNode;
  languageControl: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="auth-layout">
      <aside className="auth-story" aria-label={t('product')}>
        <Brand inverse />
        <div className="auth-story-content">
          <span className="eyebrow">{t('auth:eyebrow')}</span>
          <h2>{t('auth:heroTitle')}</h2>
          <p>{t('auth:heroDescription')}</p>
          <div className="route-illustration" aria-hidden="true">
            <div className="route-node">
              <span>
                <CarOutlined />
              </span>
              <small>{t('auth:road')}</small>
            </div>
            <div className="route-line">
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
            <div className="route-node highlighted">
              <span>
                <SendOutlined />
              </span>
              <small>{t('auth:air')}</small>
            </div>
            <div className="route-line">
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
            <div className="route-node">
              <span>
                <EnvironmentOutlined />
              </span>
              <small>{t('auth:destination')}</small>
            </div>
          </div>
        </div>
        <p className="auth-story-footnote">{t('auth:heroFootnote')}</p>
      </aside>
      <main className="auth-main">
        <header className="auth-toolbar">
          <div className="mobile-auth-brand">
            <Brand />
          </div>
          {languageControl}
        </header>
        <div className="auth-form-container">{children}</div>
        <footer className="auth-footer">{t('footer')}</footer>
      </main>
    </div>
  );
}
