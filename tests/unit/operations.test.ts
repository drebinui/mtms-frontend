import axios, { AxiosHeaders } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import {
  buildLegPatch,
  createLegSchema,
  editLegSchema,
  commandDescriptionSchema,
  legFiltersSchema,
  eventFiltersSchema,
} from '../../src/services/legSchemas';
import { canCompleteShipment, routeIssue } from '../../src/services/routeRules';
import { collectRoute, createLegsService } from '../../src/services/legsService';
import { createShipmentsService } from '../../src/services/shipmentsService';
import { historyChange } from '../../src/services/shipmentHistory';
import {
  utcInputFormat,
  utcInputValue,
  utcPickerConfig,
  utcPickerValue,
} from '../../src/shared/dates/utc';
import { formatInstant } from '../../src/shared/dates/time-zone';
import { leg, event } from '../helpers/operations';
import { shipment } from '../helpers/shipments';
import { carrier, location } from '../helpers/catalog';
const parent = shipment();
const input = {
  sequence: 1,
  transportMode: 'ROAD' as const,
  originLocationId: parent.originLocationId,
  destinationLocationId: parent.destinationLocationId,
};
function connectedRoute() {
  return [
    { ...leg(1), destinationLocationId: location(3).id },
    {
      ...leg(3),
      transportMode: 'AIR' as const,
      originLocationId: location(3).id,
      destinationLocationId: location(4).id,
    },
    { ...leg(7), originLocationId: location(4).id },
  ];
}
describe('route and leg contract rules', () => {
  it('accepts ROAD–AIR–ROAD with sequence gaps and nullable optional dates/carrier', () => {
    expect(routeIssue(parent, connectedRoute().reverse())).toBeNull();
    expect(createLegSchema.parse({ ...input, carrierId: null })).toMatchObject(input);
  });
  it.each([
    { sequence: 0 },
    { sequence: 1.5 },
    { sequence: 2147483648 },
    { status: 'READY' },
    { actualDepartureAt: null },
    { organizationId: parent.organizationId },
    { carrierId: 'invalid' },
    { plannedDepartureAt: '2026-01-01 12:00' },
  ])('rejects invalid or unsupported create fields %o', (change) => {
    expect(createLegSchema.safeParse({ ...input, ...change }).success).toBe(false);
  });
  it('validates planned and actual date order by instant, accepting offset input and missing dates', () => {
    expect(
      createLegSchema.safeParse({
        ...input,
        plannedDepartureAt: '2026-10-25T03:30:00+02:00',
        plannedArrivalAt: '2026-10-25T01:30:00Z',
      }).success,
    ).toBe(true);
    expect(
      editLegSchema.safeParse({
        ...input,
        actualDepartureAt: '2026-01-02T00:00:00Z',
        actualArrivalAt: '2026-01-01T00:00:00Z',
      }).success,
    ).toBe(false);
  });
  it('detects disconnected chains and treats cancelled sequences as reserved', () => {
    const route = connectedRoute();
    expect(routeIssue(parent, [])).toBe('empty');
    expect(routeIssue(parent, [route[0]!, route[2]!])).toBe('connection');
    expect(routeIssue(parent, [...route, { ...leg(1), status: 'CANCELLED' }])).toBe('sequence');
    expect(routeIssue(parent, [...route, { ...leg(2), status: 'CANCELLED' }])).toBeNull();
  });
  it('checks chronology across missing values and across page boundaries', () => {
    const route = connectedRoute();
    route[0]!.plannedArrivalAt = '2026-01-02T10:00:00Z';
    route[2]!.plannedDepartureAt = '2026-01-02T09:59:59Z';
    expect(routeIssue(parent, route)).toBe('chronology');
    route[2]!.plannedDepartureAt = '2026-01-02T10:00:00Z';
    expect(routeIssue(parent, route)).toBeNull();
  });
  it('requires every noncancelled leg completed and at least one active leg', () => {
    expect(canCompleteShipment([])).toBe(false);
    expect(canCompleteShipment([{ ...leg(), status: 'CANCELLED' }])).toBe(false);
    expect(
      canCompleteShipment([
        { ...leg(), status: 'COMPLETED' },
        { ...leg(2), status: 'CANCELLED' },
      ]),
    ).toBe(true);
    expect(canCompleteShipment([{ ...leg(), status: 'COMPLETED' }, leg(2)])).toBe(false);
  });
  it('builds minimal metadata patches, clears nullable values and excludes lifecycle', () => {
    const current = {
      ...leg(),
      carrierId: carrier(1).id,
      plannedArrivalAt: '2026-01-01T10:00:00Z',
    };
    expect(
      buildLegPatch(current, {
        ...input,
        carrierId: current.carrierId,
        plannedArrivalAt: '2026-01-01T12:00:00+02:00',
      }),
    ).toEqual({});
    expect(buildLegPatch(current, { ...input, carrierId: null, plannedArrivalAt: null })).toEqual({
      carrierId: null,
      plannedArrivalAt: null,
    });
    expect(editLegSchema.safeParse({ ...input, status: 'READY' }).success).toBe(false);
    expect(commandDescriptionSchema.parse('  ')).toBeUndefined();
    expect(commandDescriptionSchema.parse(' Test ')).toBe('Test');
    expect(commandDescriptionSchema.safeParse('x'.repeat(2001)).success).toBe(false);
  });
  it('validates filter pagination, UUIDs and rejects repeated values', () => {
    expect(legFiltersSchema.parse({ page: '2', status: 'READY' })).toMatchObject({
      page: 2,
      pageSize: 20,
    });
    expect(eventFiltersSchema.safeParse({ shipmentLegId: 'unknown' }).success).toBe(false);
    expect(legFiltersSchema.safeParse({ page: ['1', '2'] }).success).toBe(false);
    expect(legFiltersSchema.safeParse({ pageSize: '101' }).success).toBe(false);
  });
});
describe('complete route transport and commands', () => {
  const records = Array.from({ length: 125 }, (_, i) => leg(i + 1));
  const result = (page: number) => ({
    legs: records.slice((page - 1) * 100, page * 100),
    pagination: { page, pageSize: 100, total: 125, totalPages: 2 },
  });
  it('loads beyond 100 legs without filters and never claims a partial page is a full route', async () => {
    const list = vi.fn(async (page: number) => result(page));
    expect(await collectRoute(list, parent.id)).toHaveLength(125);
    expect(list.mock.calls).toEqual([[1], [2]]);
  });
  it.each(['count', 'duplicate', 'foreign', 'total'] as const)(
    'rejects detectable inconsistent route pages: %s',
    async (kind) => {
      await expect(
        collectRoute(async (page) => {
          const value = result(page);
          if (page === 2) {
            if (kind === 'count') value.legs = [];
            if (kind === 'duplicate') value.legs[0] = records[0]!;
            if (kind === 'foreign') value.legs[0] = leg(126, 'foreign');
            if (kind === 'total') value.pagination.total++;
          }
          return value;
        }, parent.id),
      ).rejects.toMatchObject({ code: 'ROUTE_CHANGED' });
    },
  );
  it('uses contract envelopes, endpoint paths, abort signals and explicit event commands', async () => {
    const http = axios.create();
    const requests: Array<{
      url?: string;
      method?: string;
      data: unknown;
      params: unknown;
      signal: unknown;
    }> = [];
    http.defaults.adapter = async (config) => {
      requests.push({
        url: config.url,
        method: config.method,
        data: typeof config.data === 'string' ? JSON.parse(config.data) : config.data,
        params: config.params,
        signal: config.signal,
      });
      const data = config.url?.endsWith('/events')
        ? config.method === 'post'
          ? { event: event() }
          : { events: [event()], pagination: result(1).pagination }
        : config.method === 'get' && config.url?.endsWith('/legs')
          ? result(1)
          : config.url?.includes('/legs')
            ? { leg: leg() }
            : { shipment: parent };
      return { config, status: 200, statusText: '', headers: new AxiosHeaders(), data: { data } };
    };
    const service = createLegsService(http);
    const shipments = createShipmentsService(http);
    const signal = new AbortController().signal;
    expect(await service.get(leg().id, signal)).toEqual(leg());
    expect(await service.create(parent.id, input)).toEqual(leg());
    await service.update(leg().id, { carrierId: null });
    const command = {
      eventType: 'LEG_STATUS_CHANGED' as const,
      metadata: { status: 'READY' as const },
      description: 'Ready',
    };
    expect(await service.command(leg().id, command)).toEqual(event());
    await service.list(parent.id, { page: 1, pageSize: 100 }, signal);
    await shipments.transition(parent.id, 'PLANNED');
    await shipments.events(parent.id, { page: 2 }, signal);
    expect(requests.map(({ url, method }) => [url, method])).toEqual([
      [`/legs/${leg().id}`, 'get'],
      [`/shipments/${parent.id}/legs`, 'post'],
      [`/legs/${leg().id}`, 'patch'],
      [`/legs/${leg().id}/events`, 'post'],
      [`/shipments/${parent.id}/legs`, 'get'],
      [`/shipments/${parent.id}`, 'patch'],
      [`/shipments/${parent.id}/events`, 'get'],
    ]);
    expect(requests[3]!.data).toEqual(command);
    expect(requests[5]!.data).toEqual({ status: 'PLANNED' });
    expect(requests[6]!.signal).toBe(signal);
  });
});
describe('UTC input and event metadata', () => {
  it.each(['2026-03-29 02:30:00', '2026-10-25 02:30:00', '2026-03-08 02:30:00'])(
    'preserves UTC clock fields across local DST changes: %s',
    (text) => {
      const value = utcPickerConfig.locale.parse('en_US', text, [utcInputFormat]);
      expect(value?.isUTC()).toBe(true);
      expect(utcInputValue(value)).toBe(text.replace(' ', 'T') + '.000Z');
    },
  );
  it('round trips offsets, rejects invalid dates and handles clearing', () => {
    expect(utcInputValue(utcPickerValue('2026-01-01T12:00:00+02:00'))).toBe(
      '2026-01-01T10:00:00.000Z',
    );
    expect(
      utcPickerConfig.locale.parse('en_US', '2026-02-30 12:00:00', [utcInputFormat]),
    ).toBeNull();
    expect(utcInputValue(null)).toBeNull();
    expect(formatInstant('2026-03-29T01:30:00Z', 'en', 'Europe/Berlin')).toContain('3:30');
    expect(formatInstant('2026-03-29T00:30:00Z', 'en', 'Europe/Berlin')).toContain('1:30');
  });
  it('normalizes only known event metadata and handles nullable/unavailable carriers', () => {
    expect(
      historyChange({
        ...event(),
        eventType: 'CARRIER_ASSIGNED',
        metadata: { from: null, to: carrier(1).id },
      }),
    ).toEqual({ kind: 'carrier', from: null, to: carrier(1).id });
    expect(
      historyChange({
        ...event(),
        eventType: 'LEG_STATUS_CHANGED',
        metadata: { from: 'PENDING', to: 'unexpected' },
      }),
    ).toEqual({ kind: 'leg', from: 'PENDING', to: undefined });
    expect(historyChange(event())).toBeUndefined();
  });
});
