import { Avatar, Button, Card, Descriptions, Space, Tag, Typography } from 'antd';
import { LogoutOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { ApiErrorInfo, User } from '../../interfaces/api';
import { PageTitle } from '../../shared/ui/PageTitle';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';
export function ProfileView({
  user,
  busy,
  error,
  onLogout,
}: {
  user: User;
  busy: boolean;
  error?: ApiErrorInfo | null;
  onLogout: () => Promise<void>;
}) {
  const { t } = useTranslation('users');
  return (
    <section className="catalog-page profile-page">
      <PageTitle title={t('profileTitle')} />
      <div>
        <span className="eyebrow">{t('profileEyebrow')}</span>
        <Typography.Title level={1}>{t('profileTitle')}</Typography.Title>
        <p>{t('profileDescription')}</p>
      </div>
      <ApiFeedback error={error} />
      <Card>
        <Space align="start" size={20} wrap>
          <Avatar size={64} className="account-avatar">
            {user.firstName.charAt(0)}
            {user.lastName.charAt(0)}
          </Avatar>
          <div>
            <Typography.Title level={2}>
              {user.firstName} {user.lastName}
            </Typography.Title>
            <Tag color="blue">{t(`common:roles.${user.role}`)}</Tag>
          </div>
        </Space>
        <Descriptions
          className="profile-details"
          column={{ xs: 1, md: 2 }}
          layout="vertical"
          colon={false}
          items={[
            {
              key: 'email',
              label: t('common:email'),
              children: <span className="user-text">{user.email}</span>,
            },
            { key: 'role', label: t('common:role'), children: t(`common:roles.${user.role}`) },
            {
              key: 'organization',
              label: t('common:organization'),
              children: <span className="resource-id">{user.organizationId}</span>,
            },
            {
              key: 'id',
              label: t('common:userId'),
              children: <span className="resource-id">{user.id}</span>,
            },
          ]}
        />
        <p className="shipment-reference-help">{t('profileHelp')}</p>
        <Button
          danger
          icon={<LogoutOutlined aria-hidden="true" />}
          loading={busy}
          onClick={() => {
            void onLogout();
          }}
        >
          {t('common:signOut')}
        </Button>
      </Card>
    </section>
  );
}
