import { Alert, Button, Card, Empty, Table } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import type { ApiErrorInfo, Carrier, Leg, Pagination, ShipmentEvent } from '../../interfaces/api';
import type { HistoryChange } from '../../interfaces/operations';
import { pageSizeOptions } from '../../constants/pagination';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';
import { formatInstant } from '../../shared/dates/time-zone';
interface Props {
  events: ShipmentEvent[];
  pagination?: Pagination;
  loading: boolean;
  invalidFilters: boolean;
  error?: ApiErrorInfo | null;
  legs: ReadonlyMap<string, Leg>;
  carriers: ReadonlyMap<string, Carrier>;
  changes: ReadonlyMap<string, HistoryChange | undefined>;
  timeZone: string;
  filters: ReactNode;
  onPage: (page: number, size: number) => void;
  onRetry: () => void;
  onReset: () => void;
}
export function HistoryView({
  events,
  pagination,
  loading,
  invalidFilters,
  error,
  legs,
  carriers,
  changes,
  timeZone,
  filters,
  onPage,
  onRetry,
  onReset,
}: Props) {
  const { t, i18n } = useTranslation('operations');
  const changeText = (change?: HistoryChange) => {
    if (!change) return t('catalog:notProvided');
    const value = (input: string | null | undefined) => {
      if (input === undefined) return t('unknownValue');
      if (input === null) return t('noCarrier');
      return change.kind === 'carrier'
        ? (carriers.get(input)?.name ?? input)
        : t(change.kind === 'leg' ? `legStatuses.${input}` : `shipments:statuses.${input}`);
    };
    return `${value(change.from)} → ${value(change.to)}`;
  };
  return (
    <Card title={t('historyTitle')} className="history-panel">
      <p>
        {t('historyOrder')} {t('shipments:displayZone', { zone: timeZone })}
      </p>
      {filters}
      {invalidFilters && (
        <Alert
          type="error"
          message={t('catalog:invalidFilters')}
          action={<Button onClick={onReset}>{t('catalog:reset')}</Button>}
        />
      )}
      <ApiFeedback error={error} />
      {error && <Button onClick={onRetry}>{t('common:retry')}</Button>}
      <Table<ShipmentEvent>
        rowKey="id"
        loading={loading}
        dataSource={events}
        scroll={{ x: 1000 }}
        locale={{
          emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('noEvents')} />,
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
            title: t('eventTime'),
            key: 'time',
            render: (_, event) => formatInstant(event.createdAt, i18n.language, timeZone),
          },
          {
            title: t('eventType'),
            key: 'type',
            render: (_, event) => t(`eventTypes.${event.eventType}`),
          },
          {
            title: t('legDetails'),
            key: 'leg',
            render: (_, event) =>
              event.shipmentLegId ? (
                legs.has(event.shipmentLegId) ? (
                  t('legNumber', { sequence: legs.get(event.shipmentLegId)!.sequence })
                ) : (
                  <span className="resource-id">{event.shipmentLegId}</span>
                )
              ) : (
                t('catalog:notProvided')
              ),
          },
          {
            title: t('change'),
            key: 'change',
            render: (_, event) => (
              <span className="history-change">{changeText(changes.get(event.id))}</span>
            ),
          },
          {
            title: t('commandDescription'),
            key: 'description',
            render: (_, event) => (
              <span className="shipment-description">
                {event.description ?? t('catalog:notProvided')}
              </span>
            ),
          },
          {
            title: t('author'),
            key: 'author',
            render: (_, event) =>
              event.createdBy ? (
                <span className="resource-id">{event.createdBy}</span>
              ) : (
                t('system')
              ),
          },
        ]}
      />
    </Card>
  );
}
