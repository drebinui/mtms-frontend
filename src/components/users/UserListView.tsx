import { Alert, Button, Card, Empty, Space, Table, Tag, Typography } from 'antd';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ApiErrorInfo, ManagedUser, Pagination } from '../../interfaces/api';
import { pageSizeOptions } from '../../constants/pagination';
import { PageTitle } from '../../shared/ui/PageTitle';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';
import { formatInstant } from '../../shared/dates/time-zone';
interface Props {
  users: ManagedUser[];
  pagination?: Pagination;
  loading: boolean;
  invalidFilters: boolean;
  error?: ApiErrorInfo | null;
  global: boolean;
  organizationId?: string;
  canCreate: boolean;
  filters: ReactNode;
  editor: ReactNode;
  notice: ReactNode;
  timeZone: string;
  zoneControl: ReactNode;
  onCreate: () => void;
  onRefresh: () => void;
  onReset: () => void;
  onPage: (page: number, size: number) => void;
}
export function UserListView({
  users,
  pagination,
  loading,
  invalidFilters,
  error,
  global,
  organizationId,
  canCreate,
  filters,
  editor,
  notice,
  timeZone,
  zoneControl,
  onCreate,
  onRefresh,
  onReset,
  onPage,
}: Props) {
  const { t, i18n } = useTranslation('users');
  return (
    <section className="catalog-page users-page">
      <PageTitle title={t('title')} />
      <div className="catalog-heading">
        <div>
          <span className="eyebrow">{t('eyebrow')}</span>
          <Typography.Title level={1}>{t('title')}</Typography.Title>
          <p>{t('description')}</p>
        </div>
        <Space wrap>
          <Button onClick={onRefresh} loading={loading} disabled={invalidFilters}>
            {t('catalog:refresh')}
          </Button>
          {canCreate && (
            <Button type="primary" onClick={onCreate}>
              {t('create')}
            </Button>
          )}
        </Space>
      </div>
      <Card size="small">
        <Space wrap>
          <strong>{t('organizationContext')}</strong>
          <Tag>
            {t(
              invalidFilters
                ? 'invalidContext'
                : global && !organizationId
                  ? 'allOrganizations'
                  : global
                    ? 'selectedOrganization'
                    : 'ownOrganization',
            )}
          </Tag>
          {organizationId && <span className="resource-id">{organizationId}</span>}
        </Space>
        {global && <p className="shipment-reference-help">{t('organizationHelp')}</p>}
      </Card>
      {notice}
      <Card>
        {filters}
        {invalidFilters && (
          <Alert
            type="error"
            showIcon
            message={t('catalog:invalidFilters')}
            action={<Button onClick={onReset}>{t('catalog:reset')}</Button>}
          />
        )}
        <ApiFeedback error={error} />
        {error && (
          <Button onClick={onRefresh} disabled={invalidFilters}>
            {t('common:retry')}
          </Button>
        )}
        <div className="users-display-zone">
          {zoneControl}
          <span>{t('shipments:displayZone', { zone: timeZone })}</span>
        </div>
        <Table<ManagedUser>
          rowKey="id"
          dataSource={users}
          loading={loading}
          scroll={{ x: global ? 1300 : 1050 }}
          locale={{
            emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('empty')} />,
          }}
          pagination={
            pagination
              ? {
                  current: pagination.page,
                  pageSize: pagination.pageSize,
                  total: pagination.total,
                  showSizeChanger: true,
                  pageSizeOptions,
                  onChange: onPage,
                  showTotal: (count) => t('catalog:total', { count }),
                }
              : false
          }
          columns={[
            {
              title: t('common:fullName'),
              key: 'name',
              render: (_, user) => (
                <span className="user-text">
                  {user.firstName} {user.lastName}
                </span>
              ),
            },
            {
              title: t('common:email'),
              dataIndex: 'email',
              key: 'email',
              render: (email: string) => <span className="user-text">{email}</span>,
            },
            {
              title: t('common:role'),
              key: 'role',
              render: (_, user) => <Tag>{t(`common:roles.${user.role}`)}</Tag>,
            },
            ...(global
              ? [
                  {
                    title: t('catalog:organizationOwner'),
                    key: 'owner',
                    render: (_: unknown, user: ManagedUser) => (
                      <span className="resource-id">{user.organizationId}</span>
                    ),
                  },
                ]
              : []),
            {
              title: t('common:userId'),
              key: 'id',
              render: (_, user) => <span className="resource-id">{user.id}</span>,
            },
            ...(['createdAt', 'updatedAt'] as const).map((key) => ({
              title: t(`shipments:${key}`),
              key,
              render: (_: unknown, user: ManagedUser) =>
                formatInstant(user[key], i18n.language, timeZone),
            })),
          ]}
        />
      </Card>
      {editor}
    </section>
  );
}
