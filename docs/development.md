# Development

Building the apps and running the gateway from a checkout, to work on Nuo's code or to run a fork. To use Nuo,
you do not need any of this: get the apps from the App Store and install the gateway with one command
([getting-started.md](getting-started.md)).

1. [Try the apps in demo mode](#try-the-apps-in-demo-mode): no server, no account, sample data.
2. [Run the gateway from your checkout](#run-the-gateway-from-your-checkout) and pair the apps you built with it.
3. [Build with your own Apple account](#building-with-your-own-apple-account), for a real iPhone, Mac or Apple
   Watch.

Checks, style and pull requests: [CONTRIBUTING.md](../CONTRIBUTING.md).

## Requirements

| For | You need |
|---|---|
| the apps | macOS with Xcode 26 or newer (the apps target iOS, watchOS and macOS 26), [XcodeGen](https://github.com/yonaskolb/XcodeGen) (`brew install xcodegen`) |
| the gateway | [Bun](https://bun.sh) 1.4.2 or newer, `git`; at least one agent CLI logged in (Claude Code, Codex, Gemini, Grok, OpenCode or OpenRouter, or Ollama with a model pulled, see [install.md](install.md#requirements)) |
| a real iPhone, Mac app or Apple Watch | a paid Apple Developer Program membership: the iPhone and Mac apps use push notifications and WeatherKit, and the iPhone app NFC, which a free account cannot sign ([details](#what-a-free-apple-account-can-do)) |

## Try the apps in demo mode

Demo mode runs the apps against a built-in fake gateway with sample bots, conversations, reminders, calendar and
documents. Nothing leaves the device.

```sh
git clone https://github.com/mbenaiss/nuo.git
cd nuo/ios
xcodegen generate
open Nuo.xcodeproj
```

In Xcode:

1. Choose the `Nuo` scheme (iPhone) or `NuoMac` (Mac) and an iPhone simulator or "My Mac".
2. Product, Scheme, Edit Scheme, Run, Arguments: add `-demo` under "Arguments Passed On Launch".
3. Run.

The simulator needs no Apple account. On a real device or for the Mac app, set up signing first, with a paid
Apple Developer Program membership ([below](#building-with-your-own-apple-account)).

From the command line, once the app is installed on a booted simulator:

```sh
xcrun simctl launch booted com.example.nuo -demo   # or your NUO_BUNDLE_ID
```

## Run the gateway from your checkout

The gateway runs on macOS or Linux without systemd. Everything it writes stays in `.nuo-local/` at the root of the
repository (ignored by git). This is the setup for working on the gateway; to keep one running as a service, use
the [one-line installer](install.md#one-line-install) instead (data in `~/nuo`).

```sh
make local-setup    # bun install, then 2FA enrolment: scan the QR code with an authenticator app, keep the recovery codes
make local-run      # gateway on port 8790 (LOCAL_PORT=8791 make local-run to change it); leave it running
make local-pair     # in another terminal: one-time pairing code, valid 10 minutes
```

No setting is required: push notifications, remote access, calendar, speech to text and the other integrations
are off until you configure them. Install and log in to at least one agent CLI first (`claude`, then `/login`, and
`npm i -g @agentclientprotocol/claude-agent-acp`, for example); `curl http://127.0.0.1:8790/api/health` lists the
agents the gateway found.

Then pair the app (run without `-demo`) as in [getting-started.md](getting-started.md#4-pair-the-app), with
`http://localhost:8790` as the gateway URL from the simulator or the Mac app, and `http://<your Mac's address>:8790`
from an iPhone on the same Wi-Fi. To start over, stop the gateway and delete `.nuo-local/`.

The equivalent without make, from `gateway/`:

```sh
export NUO_HOME="$PWD/../.nuo-local" NUO_SECRETS_FILE="$PWD/../.nuo-local/secrets.env" NUO_PORT=8790
bun install
bun run src/cli.ts auth-totp-setup
bun run src/index.ts
bun run src/pair.ts
```

| Variable | Meaning |
|---|---|
| `NUO_HOME` | where the gateway keeps its data (default `~/nuo`) |
| `NUO_SECRETS_FILE` | file that receives `NUO_AUTH_KEY`, the key that seals the 2FA secret (default `~/.secrets/nuo.env`) |
| `NUO_PORT`, `NUO_HOST` | listening port (default 8790) and address (default all interfaces) |

Every other setting is listed in [`deploy/nuo.env.example`](../deploy/nuo.env.example). To install a gateway on a
server from your checkout (with your [private overlay](private-overlay.md)), use
`scripts/install.sh --host you@your-server --from-local` ([install.md](install.md#install)), and
`scripts/deploy-gateway.sh` for later changes.

### Releasing the gateway

Change `VERSION` in `gateway/src/version.ts` in a pull request. Once it is merged, the Release workflow runs the
gateway's checks, then creates the tag `gateway-v<version>` and its release on GitHub. The notes are
`.github/releases/<version>.md` when that file exists, else the list of commits that touched the gateway since the
previous release. If it fails, run it again from the Actions tab. The apps have their own versions and do not go
through it.

## Building with your own Apple account

Signing settings live in `ios/Local.xcconfig`, which git ignores; `ios/Base.xcconfig` holds neutral defaults that
build for the simulator.

```sh
cp ios/Local.xcconfig.example ios/Local.xcconfig
```

| Key | Value |
|---|---|
| `DEVELOPMENT_TEAM` | your Team ID, ten characters (Xcode, Settings, Accounts, or developer.apple.com, Membership) |
| `NUO_BUNDLE_ID` | a bundle id you own, e.g. `com.lumenstudio.nuo`. The widgets, share extension and Watch app derive theirs from it |
| `NUO_APP_GROUP` | an app group, e.g. `group.com.lumenstudio.nuo` |
| `NUO_DEFAULT_GATEWAY` | optional: the gateway URL prefilled on the pairing screen |

Then `cd ios && xcodegen generate` and build. Automatic signing creates the identifiers and profiles, and registers
the app group, push and WeatherKit capabilities for you. For push notifications, create an APNs key in
your developer account and set `APNS_*` on the gateway ([install.md](install.md#push-notifications)), with
`APNS_TOPIC` equal to `NUO_BUNDLE_ID`.

On Xcode Cloud, `ios/ci_scripts/ci_post_clone.sh` writes `Local.xcconfig` from the workflow's environment
variables: `NUO_DEVELOPMENT_TEAM` (for `DEVELOPMENT_TEAM`), `NUO_BUNDLE_ID`, and optionally `NUO_APP_GROUP`,
`NUO_DEFAULT_GATEWAY`, `NUO_PUSH_RELAY_URL`, `NUO_STORAGE_PREFIX` and `NUO_EXTRA_URL_SCHEME`, URLs written plainly.
`make ci-scripts-check` tests it.

To hand your builds to a few friends (Ad Hoc for iPhone, Developer ID for Mac), see
[distribution.md](distribution.md).

### What a free Apple account can do

The iPhone and Watch apps run in the simulator, demo mode included, with no Apple account at all. A free Apple account
(a "Personal Team" in Xcode) cannot sign the apps for a real device as they are, because Apple's
[capability tables](https://developer.apple.com/help/account/reference/supported-capabilities-ios) (also
[macOS](https://developer.apple.com/help/account/reference/supported-capabilities-macos) and
[watchOS](https://developer.apple.com/help/account/reference/supported-capabilities-watchos)) reserve some of the
capabilities Nuo declares for paid members.

| Capability | Declared by | Free account |
|---|---|---|
| Push notifications (`aps-environment`) | iPhone app, Mac app | no |
| WeatherKit | iPhone app, Mac app | no |
| NFC Tag Reading (`com.apple.developer.nfc.readersession.formats`) | iPhone app | no |
| App groups | iPhone app, widgets, share extension, Watch app and complications | yes |
| Keychain sharing (`keychain-access-groups`) | every target | yes |
| HealthKit | iPhone app, Watch app | yes |
| Background modes, Live Activities (Info.plist keys) | iPhone app, Watch app | yes |
| App Sandbox | Mac app | yes |

Since the iPhone app embeds the widgets, the share extension and the Watch app, nothing installs on a real iPhone,
Mac or Apple Watch without the paid membership. Even with those three capabilities removed, Apple
[limits a free account](https://developer.apple.com/support/compare-memberships/) to profiles that expire after
7 days, 3 devices and 3 apps per device, and gives it no Ad Hoc, TestFlight or notarization.
