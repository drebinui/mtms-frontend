import { useEffect, useRef, useState } from 'react';
import { Alert } from 'antd';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { EventFilters, Leg, LegFilters, Shipment, ShipmentStatus } from '../../interfaces/api';
import { useSession } from '../../hooks/useSession';
import { useListFilters } from '../../hooks/useListFilters';
import { useCompleteRoute, useLegs, useShipmentEvents } from '../../queries/operationsQueries';
import { useLocationLabels } from '../../queries/useLocationLabels';
import { useCarrierLabels } from '../../queries/useCarrierLabels';
import { legFiltersSchema, eventFiltersSchema } from '../../services/legSchemas';
import { routeIssue, canCompleteShipment } from '../../services/routeRules';
import { historyChange } from '../../services/shipmentHistory';
import { normalizeApiError } from '../../services/apiErrors';
import { capabilitiesFor } from '../../shared/permissions';
import { legLimits, shipmentTransitions } from '../../constants/operations';
import { paginationDefaults } from '../../constants/pagination';
import { OperationsPanel } from '../../components/operations/OperationsPanel';
import { OperationsFilters } from '../../components/operations/OperationsFilters';
import { HistoryView } from '../../components/operations/HistoryView';
import { LifecycleActions } from '../../components/operations/LifecycleActions';
import { TimeZoneSelectContainer } from '../preferences/TimeZoneSelectContainer';
import { LegDetailsContainer } from './LegDetailsContainer';
import { LegEditorContainer } from './LegEditorContainer';
import { CommandContainer, type OperationAction } from './CommandContainer';
const defaults = { page: paginationDefaults.page, pageSize: paginationDefaults.pageSize };
export function ShipmentOperationsContainer({
  shipment,
  timeZone,
}: {
  shipment: Shipment;
  timeZone: string;
}) {
  const { t } = useTranslation('operations');
  const { user } = useSession();
  const capabilities = capabilitiesFor(user);
  const allowed =
    capabilities.canManageShipments &&
    (capabilities.isGlobalAdmin || user?.organizationId === shipment.organizationId);
  const canManage = allowed && shipment.status !== 'COMPLETED' && shipment.status !== 'CANCELLED';
  const [search, setSearch] = useSearchParams();
  const selected = search.get('leg');
  const legsFilters = useListFilters(legFiltersSchema, false, 'legs');
  const eventsFilters = useListFilters(eventFiltersSchema, false, 'events');
  const legs = useLegs(shipment.id, legsFilters.params);
  const route = useCompleteRoute(shipment.id);
  const events = useShipmentEvents(shipment.id, eventsFilters.params);
  const locations = useLocationLabels(shipment.organizationId);
  const carriers = useCarrierLabels(shipment.organizationId);
  const routeReady = !!route.data && !route.isFetching && !route.isError;
  const completeRoute = routeReady ? route.data : undefined;
  const issue = completeRoute ? routeIssue(shipment, completeRoute) : undefined;
  const blockedTargets: ShipmentStatus[] = [];
  if (!completeRoute || issue) blockedTargets.push('PLANNED', 'COMPLETED');
  else if (!canCompleteShipment(completeRoute)) blockedTargets.push('COMPLETED');
  const [editor, setEditor] = useState<{ leg?: Leg } | null>(null);
  const [action, setAction] = useState<OperationAction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const maxSequence = route.data?.reduce((value, leg) => Math.max(value, leg.sequence), 0);
  const nextSequence =
    routeReady && maxSequence !== undefined && maxSequence < legLimits.sequence
      ? maxSequence + 1
      : undefined;
  const openLeg = (id?: string) => {
    const next = new URLSearchParams(search);
    if (id) next.set('leg', id);
    else next.delete('leg');
    setSearch(next);
  };
  const applyLegFilters = (values: LegFilters) => {
    const parsed = legFiltersSchema.safeParse({
      ...values,
      page: 1,
      pageSize: legsFilters.params?.pageSize ?? paginationDefaults.pageSize,
    });
    if (parsed.success) legsFilters.setFilters(parsed.data);
  };
  const applyEventFilters = (values: EventFilters) => {
    const parsed = eventFiltersSchema.safeParse({
      ...values,
      page: 1,
      pageSize: eventsFilters.params?.pageSize ?? paginationDefaults.pageSize,
    });
    if (parsed.success) eventsFilters.setFilters(parsed.data);
  };
  const showHistory = (id: string) => {
    const next = new URLSearchParams(search);
    next.delete('leg');
    next.set('events.shipmentLegId', id);
    next.set('events.page', '1');
    setSearch(next);
  };
  const history = (
    <HistoryView
      events={events.data?.events ?? []}
      pagination={events.data?.pagination}
      loading={events.isFetching}
      invalidFilters={!eventsFilters.params}
      error={events.error ? normalizeApiError(events.error) : null}
      legs={new Map((route.data ?? []).map((leg) => [leg.id, leg]))}
      carriers={carriers}
      changes={
        new Map((events.data?.events ?? []).map((event) => [event.id, historyChange(event)]))
      }
      timeZone={timeZone}
      filters={
        <OperationsFilters
          history
          values={eventsFilters.params ?? defaults}
          legs={route.data ?? []}
          onApply={applyEventFilters}
          onReset={() => eventsFilters.setFilters(defaults)}
        />
      }
      onPage={(page, pageSize) =>
        eventsFilters.setFilters({
          ...eventsFilters.params,
          page: pageSize === eventsFilters.params?.pageSize ? page : 1,
          pageSize,
        })
      }
      onRetry={() => {
        void events.refetch();
      }}
      onReset={() => eventsFilters.setFilters(defaults)}
    />
  );
  return (
    <>
      {notice && <Alert type="success" showIcon message={t(notice)} />}
      <OperationsPanel
        legs={legs.data?.legs ?? []}
        pagination={legs.data?.pagination}
        loading={legs.isFetching}
        error={legs.error ? normalizeApiError(legs.error) : null}
        invalidFilters={!legsFilters.params}
        route={(route.data ?? []).filter((leg) => leg.status !== 'CANCELLED')}
        routeReady={routeReady}
        routeLoading={route.isFetching}
        routeError={route.error ? normalizeApiError(route.error) : null}
        issue={issue}
        locations={locations}
        carriers={carriers}
        timeZone={timeZone}
        canManage={canManage}
        zoneControl={<TimeZoneSelectContainer />}
        filters={
          <OperationsFilters
            values={legsFilters.params ?? defaults}
            legs={[]}
            onApply={applyLegFilters}
            onReset={() => legsFilters.setFilters(defaults)}
          />
        }
        lifecycle={
          <LifecycleActions
            targets={allowed ? shipmentTransitions[shipment.status] : []}
            blocked={blockedTargets}
            onAction={(target) => setAction({ kind: 'shipment', target })}
          />
        }
        history={history}
        onCreate={() => {
          setNotice(null);
          setEditor({});
        }}
        onOpen={openLeg}
        onPage={(page, pageSize) =>
          legsFilters.setFilters({
            ...legsFilters.params,
            page: pageSize === legsFilters.params?.pageSize ? page : 1,
            pageSize,
          })
        }
        onReset={() => legsFilters.setFilters(defaults)}
        onRefresh={() => {
          void legs.refetch();
          void route.refetch();
        }}
        overlays={
          <>
            {selected && (
              <LegDetailsContainer
                id={selected}
                shipment={shipment}
                canManage={canManage}
                timeZone={timeZone}
                onClose={() => openLeg()}
                onEdit={(leg) => {
                  setNotice(null);
                  setEditor({ leg });
                }}
                onCommand={(leg, target) => setAction({ kind: 'leg', leg, target })}
                onHistory={showHistory}
              />
            )}
            {editor && (
              <LegEditorContainer
                shipment={shipment}
                original={editor.leg}
                completeRoute={completeRoute}
                nextSequence={nextSequence}
                timeZone={timeZone}
                onClose={() => setEditor(null)}
                onSaved={(leg) => {
                  if (active.current) {
                    setEditor(null);
                    setNotice('legSaved');
                    openLeg(leg.id);
                  }
                }}
              />
            )}
            {action && (
              <CommandContainer
                shipment={shipment}
                action={action}
                completeRoute={completeRoute}
                allowed={allowed}
                onClose={() => setAction(null)}
                onSaved={() => {
                  if (active.current) {
                    setAction(null);
                    setNotice('actionSaved');
                  }
                }}
              />
            )}
          </>
        }
      />
    </>
  );
}
