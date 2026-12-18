# Getting started

Nuo has two parts:

- **the apps** for iPhone, Apple Watch and Mac, which you download;
- **the gateway**, which you install on a machine of yours (a home server, a mini PC, a VPS, a Mac that stays on).
  It runs your agents and keeps your conversations and data.

The apps only talk to your gateway; push notifications pass through the publisher's relay on their way to Apple
([push-relay.md](push-relay.md)). You do not need Xcode or an Apple developer account: building the apps yourself
is for working on Nuo's code ([development.md](development.md)).

1. [Get the apps](#1-get-the-apps)
2. [Install the gateway](#2-install-the-gateway)
3. [Sign in to an agent](#3-sign-in-to-an-agent)
4. [Pair the app](#4-pair-the-app)
5. [Reach it away from home](#5-reach-it-away-from-home)

## 1. Get the apps

| Device | Where |
|---|---|
| iPhone, iPad and Apple Watch | [App Store](https://apps.apple.com/app/nuo-personal-ai/id6824418813) |
| Mac | Mac App Store (coming soon) |

Until the Mac app is published, build it from source ([development.md](development.md)). The apps' interface is in
French for now. To look around before installing anything, tap "Essayer la démo" at the bottom of the pairing
screen: sample bots and data, nothing leaves the device, "Quitter la démo" in the settings brings the pairing back.

## 2. Install the gateway

On a Debian or Ubuntu machine, or a Mac, as the user that will own the gateway (not root):

```sh
curl -fsSL https://raw.githubusercontent.com/mbenaiss/nuo/main/install.sh | bash
```

It asks a few questions (each with a default), shows every `sudo` command before running it, then installs Bun and
the missing packages, runs the gateway as a service (systemd user service on Linux, launchd agent on macOS), enrols
the 2FA second factor and prints a pairing code. Run it again to update. Options, forks and what it changes:
[install.md](install.md#one-line-install).

A coding agent can also run it for you, on this machine or on a server over ssh:
[install-with-an-agent.md](install-with-an-agent.md).

## 3. Sign in to an agent

Nuo does not sell tokens: it drives the agent CLIs you already use, logged in with your own account. Install and log
in to at least one, as the gateway user:

| Agent | Log in |
|---|---|
| Claude Code | `claude`, then `/login` |
| Codex | `codex login` |
| Gemini (Antigravity) | `agy`, Google sign-in |
| Grok | `grok`, sign in when asked |
| OpenCode | `opencode auth login` |
| OpenRouter | `ori login`, with OpenCode installed |
| Ollama | no login: OpenCode installed, Ollama running, `ollama pull <model>` |

The installer lists the agents it found and how to install the missing ones; the full table is in
[install.md](install.md#requirements). An agent that is missing or logged out shows as unavailable in the app.

## 4. Pair the app

Open the app, on the same local network as the gateway, and fill in:

| Field | Value |
|---|---|
| Passerelle (gateway URL) | the URL the installer printed, `http://<gateway address>:8790`; from the Mac app on the gateway's Mac, `http://localhost:8790` |
| Profil | `owner` |
| Code | the pairing code the installer printed (valid 10 minutes; a new one: `cd ~/nuo/app && bun run src/pair.ts`) |
| Second factor | the current code of your authenticator app, or a recovery code |

Pairing only works from the local network (or the gateway machine itself). Each device pairs once; a friend who
shares your gateway pairs under their own profile ([profiles.md](profiles.md)).

## 5. Reach it away from home

The installer opens no port. A VPN (WireGuard, Tailscale) is the simplest way to reach the gateway from outside;
tunnels and reverse proxies are under [Network](install.md#network).

Push notifications, calendar, booking pages, speech to text and the other integrations are optional settings on
the gateway ([install.md](install.md#first-pairing)).
