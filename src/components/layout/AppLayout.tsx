import { useState } from 'react';
import { Avatar, Button, Drawer, Menu, Tag, Typography } from 'antd';
import {
  AppstoreOutlined,
  LogoutOutlined,
  MenuOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Brand } from '../../shared/ui/Brand';

import type { ReactNode } from 'react';
import type { User } from '../../interfaces/api';
import type { SessionStatus } from '../../interfaces/session';
import type { navigation as navigationDefinition } from '../../constants/routes';
interface Props {
  user: User;
  status: SessionStatus;
  pathname: string;
  navigation: readonly (typeof navigationDefinition)[number][];
  onLogout: () => Promise<void>;
  languageControl: ReactNode;
  children: ReactNode;
}
export default function AppLayout({
  user,
  status,
  pathname,
  navigation,
  onLogout,
  languageControl,
  children,
}: Props) {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = (
    <Menu
      mode="inline"
      selectedKeys={[pathname]}
      onClick={() => setMenuOpen(false)}
      aria-label={t('navigation')}
      items={navigation.map(({ path, label }) => ({
        key: path,
        icon: <AppstoreOutlined aria-hidden="true" />,
        label: <Link to={path}>{t(label)}</Link>,
      }))}
    />
  );
  const sideContents = (
    <>
      <div className="sidebar-brand">
        <Brand />
        <span>{t('product')}</span>
      </div>
      <nav>{menu}</nav>
      <div className="sidebar-bottom">
        <SafetyCertificateOutlined aria-hidden="true" />
        <span>{t('secureWorkspace')}</span>
      </div>
    </>
  );
  return (
    <div className="application-shell">
      <a className="skip-link" href="#main-content">
        {t('skipContent')}
      </a>
      <aside className="desktop-sidebar">{sideContents}</aside>
      <Drawer
        title={<Brand />}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        placement="left"
        width={280}
        closable={{ 'aria-label': t('closeMenu') }}
        closeIcon={<span aria-hidden="true">×</span>}
      >
        <nav>{menu}</nav>
      </Drawer>
      <div className="workspace-main">
        <header className="workspace-header">
          <div className="header-leading">
            <Button
              className="menu-trigger"
              icon={<MenuOutlined aria-hidden="true" />}
              aria-label={t('openMenu')}
              onClick={() => setMenuOpen(true)}
            />
            <span className="header-breadcrumb">{t('workspace')}</span>
            {status === 'refreshing' && <Tag>{t('refreshing')}</Tag>}
          </div>
          <div className="header-controls">
            {languageControl}
            <div className="header-account">
              <Avatar className="account-avatar">
                {user.firstName.charAt(0)}
                {user.lastName.charAt(0)}
              </Avatar>
              <div>
                <Typography.Text strong>
                  {user.firstName} {user.lastName}
                </Typography.Text>
                <span>{t(`roles.${user.role}`)}</span>
              </div>
            </div>
            <Button
              className="header-logout"
              type="text"
              icon={<LogoutOutlined aria-hidden="true" />}
              onClick={() => {
                void onLogout();
              }}
              aria-label={t('signOut')}
            >
              {t('signOut')}
            </Button>
          </div>
        </header>
        <main id="main-content" className="workspace-content">
          {children}
        </main>
        <footer className="workspace-footer">
          <span>{t('brand')}</span>
          <span>{t('footer')}</span>
        </footer>
      </div>
    </div>
  );
}
