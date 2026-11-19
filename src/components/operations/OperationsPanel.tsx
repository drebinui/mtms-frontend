import { Alert, Button, Card, Empty, Space, Spin, Table, Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import type { ApiErrorInfo, Carrier, Leg, Location, Pagination } from '../../interfaces/api';
import type { RouteIssue } from '../../interfaces/operations';
import { pageSizeOptions } from '../../constants/pagination';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';
import { formatInstant } from '../../shared/dates/time-zone';
import { ShipmentLocation } from '../shipments/ShipmentLocation';
import { LegStatusTag } from './LegStatusTag';
interface Props {
  legs: Leg[];
  pagination?: Pagination;
  loading: boolean;
  error?: ApiErrorInfo | null;
  invalidFilters: boolean;
  route: Leg[];
  routeReady: boolean;
  routeLoading: boolean;
  routeError?: ApiErrorInfo | null;
  issue?: RouteIssue | null;
  locations: ReadonlyMap<string, Location>;
  carriers: ReadonlyMap<string, Carrier>;
  timeZone: string;
  canManage: boolean;
  filters: ReactNode;
  lifecycle: ReactNode;
  history: ReactNode;
  overlays: ReactNode;
  zoneControl: ReactNode;
  onCreate: () => void;
  onOpen: (id: string) => void;
  onPage: (page: number, size: number) => void;
  onRefresh: () => void;
  onReset: () => void;
}
export function OperationsPanel({
  legs,
  pagination,
  loading,
  error,
  invalidFilters,
  route,
  routeReady,
  routeLoading,
  routeError,
  issue,
  locations,
  carriers,
  timeZone,
  canManage,
  filters,
  lifecycle,
  history,
  overlays,
  zoneControl,
  onCreate,
  onOpen,
  onPage,
  onRefresh,
  onReset,
}: Props) {
  const { t, i18n } = useTranslation('operations');
  return (
    <section className="operations-panel">
      <Card title={t('routeTitle')} extra={zoneControl}>
        {routeLoading && (
          <Space role="status">
            <Spin size="small" />
            {t('loadingRoute')}
          </Space>
        )}
        <ApiFeedback
          error={routeError}
          messageKey={routeError?.code === 'ROUTE_CHANGED' ? 'operations:routeChanged' : undefined}
        />
        {routeError && <Button onClick={onRefresh}>{t('common:retry')}</Button>}
        {routeReady && (
          <Alert
            type={issue ? 'warning' : 'success'}
            showIcon
            message={t(issue ? `routeIssues.${issue}` : 'routeValid')}
          />
        )}
        <ol className="route-overview" aria-label={t('routeTitle')}>
          {route.map((leg) => (
            <li key={leg.id}>
              <Tag>{leg.sequence}</Tag>
              <strong>{t(`catalog:modes.${leg.transportMode}`)}</strong>
              <div>
                <ShipmentLocation
                  id={leg.originLocationId}
                  location={locations.get(leg.originLocationId)}
                />
                <span aria-label={t('to')}> → </span>
                <ShipmentLocation
                  id={leg.destinationLocationId}
                  location={locations.get(leg.destinationLocationId)}
                />
              </div>
            </li>
          ))}
        </ol>
        <p className="shipment-reference-help">{t('routeHelp')}</p>
        {lifecycle}
      </Card>
      <Card
        title={t('legsTitle')}
        extra={
          <Space wrap>
            <Button onClick={onRefresh} loading={loading || routeLoading}>
              {t('catalog:refresh')}
            </Button>
            {canManage && (
              <Button type="primary" onClick={onCreate} disabled={!routeReady}>
                {t('addLeg')}
              </Button>
            )}
          </Space>
        }
      >
        {filters}
        {invalidFilters && (
          <Alert
            type="error"
            message={t('catalog:invalidFilters')}
            action={<Button onClick={onReset}>{t('catalog:reset')}</Button>}
          />
        )}
        <ApiFeedback error={error} />
        {error && <Button onClick={onRefresh}>{t('common:retry')}</Button>}
        <Table<Leg>
          rowKey="id"
          dataSource={legs}
          loading={loading}
          scroll={{ x: 1150 }}
          locale={{
            emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('noLegs')} />,
          }}
          pagination={
            pagination
              ? {
                  current: pagination.page,
                  pageSize: pagination.pageSize,
                  total: pagination.total,
                  pageSizeOptions,
                  showSizeChanger: true,
                  onChange: onPage,
                  showTotal: (count) => t('catalog:total', { count }),
                }
              : false
          }
          columns={[
            {
              title: t('sequence'),
              key: 'sequence',
              render: (_, leg) => (
                <Button type="link" onClick={() => onOpen(leg.id)}>
                  {t('legNumber', { sequence: leg.sequence })}
                </Button>
              ),
            },
            {
              title: t('catalog:transportMode'),
              key: 'mode',
              render: (_, leg) => t(`catalog:modes.${leg.transportMode}`),
            },
            {
              title: t('legStatus'),
              key: 'status',
              render: (_, leg) => <LegStatusTag status={leg.status} />,
            },
            {
              title: t('shipments:origin'),
              key: 'origin',
              render: (_, leg) => (
                <ShipmentLocation
                  id={leg.originLocationId}
                  location={locations.get(leg.originLocationId)}
                />
              ),
            },
            {
              title: t('shipments:destination'),
              key: 'destination',
              render: (_, leg) => (
                <ShipmentLocation
                  id={leg.destinationLocationId}
                  location={locations.get(leg.destinationLocationId)}
                />
              ),
            },
            {
              title: t('carrier'),
              key: 'carrier',
              render: (_, leg) =>
                leg.carrierId
                  ? (carriers.get(leg.carrierId)?.name ?? (
                      <span className="resource-id">{leg.carrierId}</span>
                    ))
                  : t('noCarrier'),
            },
            ...(['plannedDepartureAt', 'plannedArrivalAt'] as const).map((key) => ({
              title: t(key),
              key,
              render: (_: unknown, leg: Leg) =>
                leg[key]
                  ? formatInstant(leg[key]!, i18n.language, timeZone)
                  : t('catalog:notProvided'),
            })),
          ]}
        />
      </Card>
      {history}
      {overlays}
    </section>
  );
}
