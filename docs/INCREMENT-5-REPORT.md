# Increment 5 — Shipment realtime

Date: 2026-11-19.

## Delivered behavior

An open shipment now has one Socket.IO client in the current tab. It authenticates
with the in-memory access token in `auth.accessToken`, using the existing application
origin and `/socket.io` proxy. It registers listeners before connecting, subscribes
with `{ shipmentId }`, validates the acknowledgement, then enables the initial REST
read and resynchronizes cached shipment data. No token is added to URLs or query state.
There is no socket connection on shipment lists or other screens without an open
shipment subscription.

The detail screen displays connecting, subscribing, synchronizing, connected or
unavailable status. Transport failure or a rejected/timed-out subscription enables
REST fallback; the existing Refresh action now reloads the shipment, route, legs,
open leg details and history together. Reconnect is available explicitly, and
transport failures also retry with bounded exponential backoff. A subscription
rejection does not independently log the user out.

The shipment list explicitly describes its update scope. It has no organization-wide
subscription and refreshes when the tab returns from hidden to visible, even when
its previous data was still considered fresh. Ordinary window focus does not trigger
this added refresh, and the established `/users/me` visibility policy is unchanged.

## Protocol and synchronization

The existing backend `websocket/shipment-sockets.ts`, `docs/WEBSOCKET.md` and shipment
publication services define the protocol. No backend changes or new endpoints were
needed. Notifications contain IDs and an emission time, rather than updated records
or a durable version. REST remains the source of current shipment data.

| Notification              | Query work                                                                 |
| ------------------------- | -------------------------------------------------------------------------- |
| `shipment:updated`        | Shipment detail and private shipment lists                                 |
| `shipment:status_changed` | Detail, lists and history                                                  |
| `leg:updated`             | Parent detail, leg lists, full route, affected leg detail and history      |
| `leg:status_changed`      | The same leg queries, including completion eligibility from the full route |

Paired notifications are collected for 100 ms and merged into one query update.
Notifications arriving while a REST resync runs are retained for the next batch;
resyncs do not overlap. Malformed payloads, foreign shipment IDs and unacknowledged
notifications are ignored. Notification times are never used to discard supposedly
older versions. Reconnect always performs a complete snapshot refresh after a fresh
subscription acknowledgement, including cached child details.

Pending REST reads are cancelled before invalidation. This also handles an initial
child read without cached data: TanStack Query would otherwise reuse that in-flight
request, which might have started before the subscription or latest mutation. A late
result from that cancelled read cannot overwrite the fresh result. Inactive caches
are marked stale, and active query failures retain their normal error feedback.

Existing metadata/leg editors keep their local draft values during remote updates.
Detected changes display the existing warning; the realtime layer never applies
socket payloads directly to forms or makes implicit lifecycle transitions.

## Session and connection safety

Socket recovery calls the existing session manager. HTTP and socket recovery share
its refresh promise and cross-tab cookie lock. A same-principal HTTP token rotation
closes the old connection and creates a new authenticated handshake; changing auth
on an already connected socket is not treated as extending its token lifetime.
Server disconnects reconnect explicitly. A definitive `UNAUTHENTICATED` handshake or
subscription response permits one coordinated forced refresh before fallback;
repeated rejection cannot create an endless refresh loop.

Connections, acknowledgements, credential promises, event timers and resync results
are fenced by the current connection and session generation. Navigation attempts
unsubscribe and disconnects the old socket, clearing its listeners and auth reference.
Logout, account/organization/role changes and provider cleanup close the old connection
and stop pending reconnect/event work. The Socket.IO client's automatic reconnect is
disabled so there is one owner of retry and reauthentication. Fresh instances prevent
room recovery without authorization. Protected cache boundaries remain unchanged.

## Implementation map

- `src/realtime/shipmentRealtime.ts`: React-independent lifecycle, acknowledgement,
  recovery, fencing and event batching. `socket.ts` constructs the existing pinned
  Socket.IO client.
- `src/interfaces/realtime.ts`, `src/constants/realtime.ts`: protocol-facing ports,
  snapshot types and timings.
- `src/queries/shipmentRealtimeQueries.ts`: scoped invalidation, read cancellation,
  manual aggregate refresh and shipment-list visibility refresh.
- `src/app/RealtimeProvider.tsx`, context and `main.tsx`: one injected controller;
  `src/hooks/useShipmentRealtime.ts` binds the open shipment to it.
- Shipment containers and `components/shipments/ShipmentConnection.tsx`: presentation
  through props, with complete English/German/Spanish/Russian translations.
- The frontend E2E harness mounts the existing backend socket publisher and closes it
  during teardown. It continues to use a labelled disposable database and loads the
  adjacent backend read-only.

## Verification

- `npm test -- --maxWorkers=1`: 220 tests passed in 21 files, including 21 new
  realtime tests. The final run was separated from production builds.
- TypeScript, ESLint, Prettier, whitespace checks and the production build passed.
- OpenAPI provenance/generated-type checks and comparison with the supplied backend
  contract passed. No HTTP contract or dependency changes were needed.
- Chromium: all 21 real-backend scenarios passed, including 4 new realtime cases
  and 17 catalog/lifecycle/shipment/authentication regressions.
- Firefox: all 3 realtime transport/UI scenarios passed.
- Linux WebKit: all 3 realtime transport/UI scenarios passed.

The temporary WebKit server was stopped. No labelled E2E database containers or
Increment 5 QA containers remained after cleanup.

Tests cover acknowledgement-before-read, batching all four event types, notifications
arriving during resync, stale credential/acknowledgement fencing, navigation/logout,
role changes, REST fallback, bounded authentication recovery, JWT rotation, shared
HTTP/socket refresh, private query scope, cancellation of unseeded stale reads and
hidden-to-visible list refresh. Storage-coordination failure does not trigger a
protected list request.

The expiry browser fixture signs only a synthetic token for the disposable backend
with an earlier expiry while retaining the advertised TTL. It exercises an explicit
server disconnect followed by definitive handshake rejection, one coordinated refresh
and successful reauthentication. The normal backend and its 900-second contract are
unchanged. Browser test retries remain zero. The same UI/transport journeys are run
in multiple engines; the timed expiry assertion is run once in Chromium.

## Remaining limitations

Delivery is best effort. The backend has no replay/outbox, durable notification
inbox, organization-wide room or cross-instance adapter. Changes during a gap are
recovered by REST after reconnect; unavailable sockets leave manual REST refresh
available. An idle revoked connection can remain open until expiry because the
backend does not broadcast session revocation. Each subscription/delivery still
checks backend authorization, and known session boundaries clear protected caches.
A server-side role/access change has no dedicated client notification when it silently
removes a room; identity reconciliation, REST authorization failures or the next
authenticated reconnect discover that change.

No version/ETag write precondition was added. Concurrent edits of the same field can
still overwrite each other; remote warnings and minimal PATCH preserve existing
behavior without claiming optimistic locking.

No dependency or browser API upgrade was introduced. The existing Socket.IO client
uses WebSocket and HTTP polling, with promises, timers, Set/Map and the established
browser/session APIs. Vite's JavaScript/CSS targets remain Chrome/Edge/Firefox 100
and Safari 15.4 (matching the Opera 86 Chromium baseline). Current engine tests are
regression evidence, not certification of those historical branded versions.

The build retains the existing Zod annotation and large-chunk warnings. The main
chunk is approximately 1,080.5 kB minified / 348.8 kB gzip after including the socket
client and realtime validation. No unrelated bundle restructuring was included.

Increment 6, backend extensions and deployment remain separate work. No commit or
application deployment is performed by this increment.
