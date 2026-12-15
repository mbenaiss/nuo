# Using your Mac from Nuo

The gateway stays on its server. A small program on your Mac, the companion, keeps a connection open to it, and through
that connection the gateway can use the Mac:

- **Browser**: a Chrome window on the Mac, which your bots drive (Playwright included) and which you watch and control
  from the iPhone or the Mac app, like the shared browser of the server.
- **Terminal**: a shell on the Mac, opened from the apps. The same screen opens a shell on the gateway's machine.
- **Commands**: your bots run shell commands on the Mac, so they reach its projects, files and apps.

Each one is a switch, off until you turn it on with Face ID or Touch ID. Only the owner's profile has computers.

```
 iPhone / Mac app ──▶ gateway (your server) ◀── companion (your Mac) ──▶ Chrome, shells, commands
                          ▲
                          └── bots
```

The Mac calls the gateway, never the other way round: no port is opened on the Mac, and it can be behind any router as
long as it reaches the gateway at home or through your VPN. The app itself needs no new permission.

## Install

You need [Bun](https://bun.com) on the Mac, and Google Chrome (or Chromium, Brave or Edge) for the browser.

1. In the app, at home or on the VPN: **Settings > Computers > Add a computer**. It shows a code, valid 10 minutes and
   used once, and the command to run.
2. In Terminal, on the Mac:

   ```sh
   git clone https://github.com/mbenaiss/nuo && nuo/gateway/scripts/companion.sh install --url https://nuo.example.com
   ```

   It builds the program, asks for the code, and installs a launch agent (`nuo.companion`) that starts it with your
   session. Every paired device is told that a computer was added.
3. Back in the app, open the computer and turn on what you want.

`--name "MacBook"` chooses its name (you can rename it in the app). A gateway reached over plain `http://` is refused
unless you add `--insecure-http`: whoever answers at that address gets a shell on the Mac, so keep it for a VPN that
encrypts already (Tailscale, WireGuard).

To update, pull the repository and run `companion.sh install` again: the link is kept. `companion.sh uninstall` removes
the program and the link, and keeps the Chrome profile; remove the computer in the app too. Removing it in the app
is enough to cut it off: its key is refused from then on, and the program stops if it was connected.

| On the Mac | |
|---|---|
| `~/Library/Application Support/Nuo Companion/` | the program, `config.json` (600: gateway address and private key) and the Chrome profile |
| `~/Library/LaunchAgents/nuo.companion.plist` | the launch agent |
| `~/Library/Logs/nuo-companion.log` | its log |

The program also has its own commands, run from that folder:

```sh
./nuo-companion status
./nuo-companion deny terminal     # this Mac refuses terminals whatever the app says; `allow terminal` undoes it
launchctl kickstart -k gui/$(id -u)/nuo.companion     # restarts it
```

`allow` and `deny` (`browser`, `terminal`, `commands`) apply when the companion restarts. They can only narrow what the
app turned on: both must say yes.

## Use it

- **Terminal.** iPhone: **Settings > Terminal**. Mac: **⇧⌘T**. Each new terminal asks for Face ID or Touch ID. A
  terminal goes on when you leave the screen, lock the phone or change network, and shows where it was when you come
  back; it ends when you close it, after 12 hours without anyone looking at it, when the gateway restarts, when the
  computer disconnects (for its terminals), or when the device that opened it is revoked. Another device never sees it.
- **Browser.** In the browser screen, the `…` menu chooses the server's browser or one of your computers. The window is
  also on the Mac's screen. It is a Chrome profile of its own, without your everyday sessions: log in there once, from
  the app or on the Mac, and it stays logged in.
- **Bots.** They are told which computers they can use and how. Ask "run the tests of my project on my Mac" or "open
  this page in my Mac's browser". A bot set to ask shows a card for each command, a read-only bot never reaches the Mac,
  and a bot set to run without asking does not ask there either.

A Mac that sleeps is offline: the app says so, and the link comes back by itself when it wakes up.

### From the gateway's shell

What the bots use works for your own scripts on the gateway's machine (from `~/nuo/app`):

```sh
bun run src/cli.ts mac-status
bun run src/cli.ts mac-exec --cwd ~/projects/shop -- 'npm test'
bun run src/cli.ts mac-exec --stdin -- 'cat > ~/notes/todo.md' < todo.md
playwright-cli attach --cdp="$(bun run src/cli.ts mac-browser)" -s=mac
```

With several computers, name one with `--mac "MacBook"`. `mac-exec` prints the output as it comes and exits with the
command's code; it stops the command after 10 minutes unless `--timeout <seconds>` says otherwise.

## Settings of the gateway

| Variable | Default | |
|---|---|---|
| `NUO_TERMINAL_REMOTE` | off | `1` lets the apps open and use terminals from the internet address too, not only from home or the VPN. Ignored unless `NUO_CF_ACCESS_TEAM` and `NUO_CF_ACCESS_AUD` are set. From the internet each terminal opened and each connection to one takes a Face ID signed by the device's Face ID key (the one of the secrets, set up from home: the app does it the first time a terminal is opened at home), never the passcode, and every device gets a push ([security.md](security.md#your-computers)) |
| `NUO_COMPANION_CDP_PORT` | `9333` | first loopback port on which the gateway exposes the computers' browsers, one port per computer (8 at most) |

Adding a computer, and its link to the gateway, are refused from the internet address whatever these say: a Mac away
from home needs the VPN.

## Before you link a Mac

- **Browser** alone already reaches files: that Chrome can open the ones of your user, upload them and save downloads, for
  your bots as for you.
- Turning on **Terminal** or **Commands** gives the gateway everything your user can do on that Mac. Whoever controls
  the gateway's machine then controls the Mac as well ([security.md](security.md#your-computers)).
- On a computer your employer manages, a program that gives a server of yours a shell may be against the rules and may
  raise alerts. Ask first.
- macOS asks on the Mac's screen when the companion, or a command it runs, opens a protected folder (Documents, Desktop,
  Downloads) or controls another app for the first time.
