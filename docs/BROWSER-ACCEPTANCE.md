# Browser release acceptance

The declared browser baselines remain Chrome 100, Edge 100, Firefox 100, Safari 15.4
and Opera 86. Vite's JavaScript and CSS targets retain the matching engine versions.
This increment adds deployment/CI code and does not introduce browser runtime APIs or
upgrade application dependencies.

## Automated engine coverage

Manual CI dispatch with **Run HTTPS browser E2E** enabled runs the complete real-backend
suite in the Playwright-pinned Chromium, Firefox
and WebKit engines against the same production image through Caddy HTTPS. Coverage
includes authentication and shared-cookie tabs, Secure/HttpOnly refresh cookies,
tenant permissions, pagination, translations, responsive views, catalog and shipment
forms, ROAD/AIR lifecycle, history, Socket.IO resynchronization, REST fallback and
production delivery/cache rules.

For the current DEV stage, browser E2E does not run on automatic pushes or pull
requests and does not gate image publication. Required CI retains code checks,
unit/component tests, the production build and the standalone image smoke test.

On macOS 14, use the matching Linux WebKit server described in the README. Current
Playwright engines do not establish acceptance of historical branded versions.

For an already installed branded Google Chrome, set `MTMS_E2E_BRANDED_CHROME=1` and
run Playwright with `--project=chrome`. The optional project uses a fresh browser
context and does not use the operator's personal profile. The three-engine CI matrix
and ordinary browser suite do not require that external installation.

## Exact-version and branded checks

On 2026-11-20, installed Google Chrome 157.0.8103.79 passed all 27 full-suite browser
journeys against the production HTTPS proxy. This establishes that installed branded
version's result, independently of the exact Chrome 100 baseline below.

Use isolated browser/OS images or an approved browser service for the following matrix.
Use dedicated pilot accounts and normal public HTTPS; do not run fixture initialization
against DEV. Record the browser's full version, OS, frontend/backend digests, date and
result. An emulated user agent is not an exact-version test.

| Browser | Minimum | Additional acceptance                            |
| ------- | ------- | ------------------------------------------------ |
| Chrome  | 100     | Current stable branded Chrome                    |
| Edge    | 100     | Current stable branded Edge                      |
| Firefox | 100     | Current stable Firefox                           |
| Safari  | 15.4    | Matching Safari/macOS or iOS plus current Safari |
| Opera   | 86      | Current stable branded Opera                     |

For each environment verify JavaScript startup, responsive CSS, translated forms,
keyboard focus/dialog return, date/time-zone display and entry, login/reload, concurrent
tabs, logout cache clearing and the translated capability view when storage coordination
is unavailable. Check both WebSocket and HTTP polling, reconnect and unsaved drafts.
Record unsupported capabilities honestly; do not silently disable session coordination.

Exact-version and additional branded runs remain pending until the matching environments
are available. Automated engine results and public DEV smoke results are recorded in
the increment report separately from this matrix.
