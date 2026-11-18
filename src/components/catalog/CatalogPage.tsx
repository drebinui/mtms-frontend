import { Alert, Button, Card, Empty, Space, Table, Tag, Typography } from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import type { ReactNode } from 'react';
import type { TableProps } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ApiErrorInfo, Pagination } from '../../interfaces/api';
import type { CatalogResource } from '../../interfaces/catalog';
import { pageSizeOptions } from '../../constants/pagination';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';
import { PageTitle } from '../../shared/ui/PageTitle';

interface Props<T extends { id: string }> {
  resource: CatalogResource;
  records: T[];
  columns: TableProps<T>['columns'];
  pagination?: Pagination;
  loading: boolean;
  error?: ApiErrorInfo | null;
  invalidFilters: boolean;
  canCreate: boolean;
  created: boolean;
  filters: ReactNode;
  form: ReactNode;
  onCreate: () => void;
  onRefresh: () => void;
  onReset: () => void;
  onPage: (page: number, pageSize: number) => void;
}
export function CatalogOwnership({
  organizationId,
  global,
}: {
  organizationId: string | null;
  global: boolean;
}) {
  const { t } = useTranslation('catalog');
  return organizationId === null ? (
    <Tag color="blue">{t('shared')}</Tag>
  ) : (
    <div>
      <Tag>{t('private')}</Tag>
      {global && <span className="resource-id">{organizationId}</span>}
    </div>
  );
}
export function CatalogPage<T extends { id: string }>({
  resource,
  records,
  columns,
  pagination,
  loading,
  error,
  invalidFilters,
  canCreate,
  created,
  filters,
  form,
  onCreate,
  onRefresh,
  onReset,
  onPage,
}: Props<T>) {
  const { t } = useTranslation('catalog');
  return (
    <section className="catalog-page">
      <PageTitle title={t(`${resource}.title`)} />
      <div className="catalog-heading">
        <div>
          <span className="eyebrow">{t('eyebrow')}</span>
          <Typography.Title level={1}>{t(`${resource}.title`)}</Typography.Title>
          <Typography.Paragraph>{t(`${resource}.description`)}</Typography.Paragraph>
        </div>
        <Space wrap>
          <Button
            icon={<ReloadOutlined aria-hidden="true" />}
            onClick={onRefresh}
            loading={loading}
            disabled={invalidFilters}
          >
            {t('refresh')}
          </Button>
          {canCreate && (
            <Button type="primary" icon={<PlusOutlined aria-hidden="true" />} onClick={onCreate}>
              {t(`${resource}.create`)}
            </Button>
          )}
        </Space>
      </div>
      {!canCreate && <p className="catalog-readonly">{t('readOnly')}</p>}
      {created && <Alert type="success" showIcon message={t(`${resource}.created`)} />}
      <Card className="catalog-card">
        {filters}
        {invalidFilters && (
          <Alert
            type="error"
            showIcon
            message={t('invalidFilters')}
            action={<Button onClick={onReset}>{t('reset')}</Button>}
          />
        )}
        <ApiFeedback error={error} />
        {error && (
          <Button className="catalog-retry" onClick={onRefresh} loading={loading}>
            {t('common:retry')}
          </Button>
        )}
        <Table<T>
          rowKey="id"
          dataSource={records}
          columns={columns}
          loading={loading}
          scroll={{ x: resource === 'locations' ? 1050 : 700 }}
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
                  pageSizeOptions: pageSizeOptions,
                  onChange: onPage,
                  showTotal: (total) => t('total', { count: total }),
                }
              : false
          }
        />
      </Card>
      {form}
    </section>
  );
}
