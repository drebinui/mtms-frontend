import { useEffect, useState } from 'react';
import { Avatar, Card, Descriptions, Space, Tag, Typography } from 'antd';
import {
  CheckCircleFilled,
  IdcardOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useSession } from '../../modules/auth/session';
import { capabilitiesFor } from '../../shared/permissions';
import { PageTitle } from '../../shared/ui/PageTitle';
import { LanguageSelect } from '../../shared/ui/LanguageSelect';
import { TimeZoneSelect } from '../../shared/ui/TimeZoneSelect';
import { formatInstant, useTimeZone } from '../../shared/dates/time-zone';

export default function WorkspacePage() {
  const { t, i18n } = useTranslation();
  const { user } = useSession();
  const { timeZone } = useTimeZone();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  if (!user) return null;
  const capabilities = capabilitiesFor(user);
  return (
    <>
      <PageTitle title={t('workspace')} />
      <section className="workspace-welcome">
        <div>
          <span className="eyebrow">{t('overview')}</span>
          <h1>{t('workspaceIntro', { name: user.firstName })}</h1>
          <p>{t('workspaceDescription')}</p>
        </div>
        <div className="connection-pill">
          <CheckCircleFilled aria-hidden="true" />
          {t('sessionConnected')}
        </div>
      </section>
      <div className="workspace-grid">
        <Card
          className="identity-card"
          title={
            <Space>
              <IdcardOutlined aria-hidden="true" />
              {t('identity')}
            </Space>
          }
        >
          <p className="card-description">{t('identityDescription')}</p>
          <div className="identity-summary">
            <Avatar size={60} className="account-avatar">
              {user.firstName.charAt(0)}
              {user.lastName.charAt(0)}
            </Avatar>
            <div>
              <h2>
                {user.firstName} {user.lastName}
              </h2>
              <Tag color="blue">{t(`roles.${user.role}`)}</Tag>
            </div>
          </div>
          <Descriptions
            column={1}
            colon={false}
            layout="vertical"
            items={[
              { key: 'email', label: t('email'), children: user.email },
              {
                key: 'organization',
                label: t('organization'),
                children: <span className="resource-id">{user.organizationId}</span>,
              },
              {
                key: 'user',
                label: t('userId'),
                children: <span className="resource-id">{user.id}</span>,
              },
            ]}
          />
        </Card>
        <Card
          className="preferences-card"
          title={
            <Space>
              <SettingOutlined aria-hidden="true" />
              {t('preferences')}
            </Space>
          }
        >
          <p className="card-description">{t('preferencesDescription')}</p>
          <div className="workspace-preferences">
            <LanguageSelect id="preferences-language" />
            <TimeZoneSelect />
          </div>
          <div className="zone-preview">
            <time dateTime={new Date(now).toISOString()}>
              {formatInstant(now, i18n.language, timeZone)}
            </time>
            <span>{timeZone}</span>
          </div>
        </Card>
        <Card
          className="access-card"
          title={
            <Space>
              <SafetyCertificateOutlined aria-hidden="true" />
              {t('access')}
            </Space>
          }
        >
          <div className="access-content">
            <div>
              <Typography.Paragraph>{t('accessDescription')}</Typography.Paragraph>
              <p>{t(`roleDescription.${user.role}`)}</p>
            </div>
            <Space wrap>
              <Tag>
                {t(capabilities.canManageShipments ? 'operationalAccess' : 'readOnlyAccess')}
              </Tag>
              {capabilities.canManageUsers && <Tag>{t('administratorAccess')}</Tag>}
              {capabilities.isGlobalAdmin && <Tag>{t('globalAccess')}</Tag>}
            </Space>
          </div>
        </Card>
      </div>
    </>
  );
}
