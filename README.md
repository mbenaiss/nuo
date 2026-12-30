# Nuo

Your personal assistant, on your own server, in your pocket.

Nuo is a self-hosted personal assistant: a gateway that runs agents (Claude Code, Codex, Grok, Gemini, OpenCode, Ollama, OpenRouter) on a machine
you own, with native iPhone, Mac and Apple Watch apps to talk to them. Each agent becomes a bot with its own instructions, memory
and tools; around them, Nuo keeps your calendar, reminders, documents and data in one place that your bots can read
and update.

[![Nuo demo: chat with a bot on iPhone, then the Mac app](docs/media/nuo-demo.gif)](https://mbenaiss.github.io/nuo/media/nuo-demo.mp4)

Watch the [full demo (70 s)](https://mbenaiss.github.io/nuo/media/nuo-demo.mp4).

<p>
  <img src="docs/media/iphone-session.png" alt="A run recap card with pace, heart rate zones and laps on iPhone" width="220">
  <img src="docs/media/iphone-drink.png" alt="A scanned drink with its score card on iPhone" width="220">
  <img src="docs/media/iphone-home.png" alt="A home card with an open window alert and room readings from Home Assistant on iPhone" width="220">
</p>
<p>
  <img src="docs/media/mac-chat.png" alt="A conversation in the Mac app" width="670">
  <img src="docs/media/mac-dashboard.png" alt="A dashboard in the Mac app" width="670">
  <img src="docs/media/mac-docs.png" alt="A Markdown document in the Mac app" width="670">
</p>

## Features

- **Bots on real agents.** Chat with Claude Code, Codex, Grok, Gemini, OpenCode, OpenRouter or local Ollama models running on your server, with streaming
  answers, tool calls you approve from the phone, slash commands, attachments and rich cards.
- **Conversations side by side.** One list of every conversation with every bot, the same on the Mac and the iPhone: which
  ones run, wait for you, failed or were not read yet, with a clear title, the folder they work in, pins, archives,
  sorting and grouping.
- **Projects.** Conversations of any bot brought together around one subject, with the instructions, the files and the
  git repositories they all get.
- **Native apps.** SwiftUI apps for iPhone, Mac and Apple Watch, with widgets, a share extension, dictation and
  meeting transcription, Face ID lock.
- **Widgets your bots make.** Ask a bot « make me a widget that shows… » and it builds a Home Screen widget, kept
  current from your data, by countdowns or by a scheduled run of the bot.
- **Calendar and booking.** One merged agenda of every calendar on your devices, event creation, travel time alerts,
  and public booking pages for others to pick a slot.
- **Reminders, projects and places.** Time and location reminders, areas and projects, pushed by the gateway.
- **Documents and data.** A git-backed Markdown workspace with a rich editor, typed collections in SQLite with full
  history, and dashboards built from SQL.
- **Scheduled tasks.** Prompts and commands that run on a schedule and report back, and a morning brief that sums up
  your night, your day, the emails that need you and the weather, with the week on Mondays.
- **Shared browser.** A persistent Chrome on the server that your agents drive and you watch live from the app.
- **Your Mac too.** Link a Mac to the gateway and its browser, a terminal and its commands are there for you and your
  bots, from the iPhone as well; the gateway stays on its server ([how](docs/companion.md)).
- **Your code.** Give each task its own git worktree, read what your bots change, follow the pull request and open the
  development server, on the gateway's machine or on your Mac ([how](docs/code.md)).
- **Health and workouts.** Bots read Apple Health on the iPhone at the moment of the question and put structured
  sessions on the Apple Watch. Each morning, a bot can tell you when your resting heart rate, HRV or sleep left your
  usual, what may explain it (a late session, a busy day, a late night) and a small experiment to try
  ([how](docs/health.md#trends-explained)).
- **NFC tags and Wallet cards.** A bot writes or reads an NFC sticker with the iPhone, and makes cards with a code to
  add to Apple Wallet ([how](docs/nfc-wallet.md)).
- **3D parts.** Ask for a phone stand or a box: a bot asks what it needs, designs it in real CAD, checks that it prints and
  fits, and gives you a page where you turn it, push it, load it and watch it print ([how](docs/3d-parts.md)).
- **Goals and habits.** « 3 workouts a week », « 10,000 steps 5 days a week »: Nuo counts them in Health and Muscu,
  tells you when one is reached, and proposes a free slot of your calendar for what is missing ([how](docs/goals.md)).
- **Ideas from your Reels.** Share an Instagram Reel to Nuo: it reads it, files it by itself, and turns it into a recipe to
  cook, places on a map, a workout or a habit to try, which your bots find again when you ask ([how](docs/ideas.md)).
- **Favorites.** A heart on what your bots show (an article, an outfit, a recipe, a trip, an idea) keeps it in one list, and
  your bots know what you like ([how](docs/favorites.md)).
- **Trips.** Flights and trains found in your booking mails (Gmail) are followed like parcels: delays, gate or platform,
  cancellations pushed, and « Leave now » counted back from the time to be at the airport or the station ([how](docs/travel.md)).
- **Your car.** With a Bluetooth OBD adapter in the car, the iPhone takes a reading each time you get in (fault codes,
  check engine light, battery, temperatures, fuel, mileage), and your bots read them, or the car live ([how](docs/car-obd.md)).
- **One bot that sees everything.** A general bot reads all your other bots, what they remember and their conversations,
  and every source at once: agenda, reminders, trips, parcels, documents, goals, health and car. It tells you when they
  clash (a meeting during a flight, a payment or a parcel due while you are away, a goal a trip leaves no room for, a
  car fault before a drive), and writes on its own only when something new clashes.
- **Secret conversations.** A conversation that keeps nothing: the bot works without its memory, no list or search
  shows it, and its messages, files and the agent's own session are erased as soon as you leave it.
- **Profiles.** A few friends can share one gateway, each isolated in their own profile and Linux user.
- **Security first.** Device keys in the Secure Enclave, short bound tokens, TOTP enrolment, network zones,
  step-up with Face ID for dangerous actions ([security model](docs/security.md)).

## How it works

```
 iPhone / Mac / Watch apps ──HTTPS + WebSocket──▶ gateway (Bun, TypeScript) ──ACP──▶ agent CLIs
                                                    │                              (Claude Code, Codex, Grok, Gemini, OpenCode, Ollama, OpenRouter)
                                                    ├── SQLite: conversations, devices, data, calendar mirror
                                                    ├── git: Markdown documents
                                                    └── MCP server: lets bots use reminders, calendar, data, devices
```

The gateway is the only thing the apps talk to. It runs the agents through the
[Agent Client Protocol](https://agentclientprotocol.com), stores everything on your machine, and sends push
notifications through APNs. Reach it on your local network, through a VPN, or through a tunnel.

## Install

You download the apps and install only the gateway, on a machine of yours. No Xcode, no Apple developer account.

### Apps

| Device | Where |
|---|---|
| iPhone, iPad and Apple Watch | [App Store](https://apps.apple.com/app/nuo-personal-ai/id6824418813) |
| Mac | Mac App Store (coming soon) |

Until the Mac app is published, build it from source ([docs/development.md](docs/development.md)).

### Gateway

On a Debian or Ubuntu machine, or a Mac, as the user that will own the gateway:

```sh
curl -fsSL https://raw.githubusercontent.com/mbenaiss/nuo/main/install.sh | bash
```

It shows its plan and every `sudo` command before running it, installs Bun and the missing packages, runs the
gateway as a service (systemd user service on Linux, launchd agent on macOS), then opens `nuo setup`: two steps (which AI
agent, then pairing your iPhone or Mac); the rest is set from the apps. Away from home: `nuo internet` (your VPN, or
Cloudflare). Everything that needs no key is on; what
needs your own setup (Google, booking pages, Wallet, webhooks) waits in `nuo features`; `nuo` opens everything as a menu. Run the install command again (or `nuo update`) to update. `bash -s -- --yes` accepts every default,
`--dry-run` shows the plan without changing anything, `--uninstall` removes it. Options, forks and what it changes:
[docs/install.md](docs/install.md#one-line-install).

**With a coding agent.** [docs/install-with-an-agent.md](docs/install-with-an-agent.md) holds a prompt to paste into
Claude Code, Codex, Gemini CLI or another coding agent, which then installs the gateway for you on this machine or
on a server over ssh, and reports what it did.

### Sign in to an agent

Nuo drives the agent CLIs you already use, with your own account: log in to at least one on the gateway machine
(`claude` then `/login`, `codex login`, `agy`, `grok`, `opencode auth login` or `ori login` for OpenRouter), or run local models with Ollama,
which needs no account. `nuo agents` installs them and opens their sign-in.

### Pair

Open the app on the same network as the gateway and type the gateway URL, the profile `owner`, the pairing code and
the code of your authenticator app. Step by step, and how to reach the gateway away from home:
[docs/getting-started.md](docs/getting-started.md).

## Documentation

| Topic | |
|---|---|
| [Getting started](docs/getting-started.md) | the apps, the gateway, signing in to an agent, pairing |
| [Server install](docs/install.md) | one-line install, network, push, upgrade, backup, move, uninstall |
| [Install with an agent](docs/install-with-an-agent.md) | a prompt for a coding agent that installs Nuo for you |
| [Private overlay](docs/private-overlay.md) | keep your own bots, tools and collections out of the repository |
| [Using your Mac](docs/companion.md) | link a Mac: its browser, a terminal and commands from Nuo |
| [Following your code](docs/code.md) | git repositories, worktrees, changes, pull requests and previews from Nuo |
| [Security model](docs/security.md) | threat model and the layers that answer it |
| [Profiles](docs/profiles.md) | sharing a gateway with friends |
| [Development](docs/development.md) | building the apps, demo mode, a gateway from your checkout |
| [Distribution](docs/distribution.md) | Ad Hoc iPhone builds and notarized Mac builds of your own |
| [Protocol](docs/protocol.md) | REST and WebSocket API between apps and gateway |
| [Files on the gateway](docs/layout.md) | what lives where under `~/nuo` |
| [Data](docs/data.md), [Documents](docs/documents.md), [Calendar](docs/calendar.md), [Health](docs/health.md), [NFC and Wallet](docs/nfc-wallet.md), [Car](docs/car-obd.md) | feature references |

## Repository layout

| Folder | What |
|---|---|
| `gateway/` | Bun/TypeScript gateway: bots, agents, profiles, auth, schedules, data |
| `ios/` | SwiftUI apps (iPhone, Mac, Watch, widgets, share extension) and the document editor |
| `scripts/`, `deploy/` | install, deploy, backup and host setup |
| `docs/` | documentation |

## Contributing

Issues and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md), and
[docs/development.md](docs/development.md) to build the apps and run a gateway from your checkout. Report security
issues privately as
described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
