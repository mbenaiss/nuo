# Push notifications and the push relay

Apple delivers a push to an app only when it is signed with an APNs key of the developer account that publishes
that app. A gateway reaches the apps it pairs with in one of two ways:

| Apps | Gateway setting | Path of a push |
|---|---|---|
| from the App Store | nothing to set | gateway, then the publisher's relay, then APNs |
| built and signed with your own account | `APNS_*` with your key, `APNS_TOPIC` = your `NUO_BUNDLE_ID` | gateway, then APNs |

The app names its publisher's relay when it registers its push token with the gateway (`pushRelay` in
`POST /api/devices` and `POST /api/live-activities`, [protocol.md](protocol.md)); a build sets it with
`NUO_PUSH_RELAY_URL` in `ios/Local.xcconfig`, and leaves it empty when it has no relay. The gateway only uses it when
it has no APNs key of its own. Every kind of push takes that path: answers and alerts, the silent wake that lets a
bot read Apple Health on the iPhone, and Live Activity updates.

## What the relay sees

The relay forwards a push as the gateway built it: the device token, the environment, the push type and the
payload, that is the notification's title and text (a bot's name and the start of its answer, a reminder) and the
ids the app needs to open the right screen. It keeps nothing: no payload is logged or stored, only a count of recent
requests per device token and per address, kept in memory for an hour to limit them.

To keep every notification on your own machines, set `NUO_PUSH_RELAY_URL=off` on the gateway (no push at all with
the App Store apps) or build the apps with your own account and key. `NUO_PUSH_RELAY_URL=https://…` sends every
app's pushes to that relay instead of the one the app names.

## Running a relay

A gateway that holds the APNs key of the apps it publishes can relay for other gateways: set `APNS_*`, then list the
public hostnames of the relay in `NUO_PUSH_RELAY_HOSTS`. On those hostnames the gateway answers `POST /v1/push` and
nothing else, outside Cloudflare Access, like the booking and hooks hostnames ([security.md](security.md)).

```http
POST /v1/push
content-type: application/json

{"environment":"production","token":"<device token, hex>","type":"alert","priority":"10",
 "body":{"aps":{"alert":{"title":"Coach","body":"…"}}},"collapseId":"<optional, 64 characters at most>"}
```

| Field | Values |
|---|---|
| `environment` | `production` (App Store, TestFlight, Ad Hoc) or `development` (Xcode builds) |
| `type` | `alert`, `background` (priority `5` only) or `liveactivity` |
| `priority` | `"10"` or `"5"` |
| `body` | the APNs payload, 4 KB at most |

The relay sets the topic itself from `APNS_TOPIC` (with `.push-type.liveactivity` for Live Activities), so a caller
can only reach the relay's own app. It answers `200` with APNs' verdict, `{"ok":false,"invalid":true,"status":410,
"reason":"Unregistered"}` for example, so the calling gateway forgets dead tokens; `400` for anything that is not a
push of the apps, `413` over 4 KB, `429` past 600 pushes an hour for one device token or 6,000 for one address.

A build points its apps at a relay with `NUO_PUSH_RELAY_URL = https:/$()/push.example.com` in `ios/Local.xcconfig`
(the `$()` keeps xcconfig from reading `//` as a comment).
