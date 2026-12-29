<p align="center">
  <img src="../src/assets/image/libregate-logo.png" alt="LibreGate" width="144">
</p>

<h1 align="center">
  🗽 LibreGate Connect
</h1>

<p align="center">
  LibreGate client for Windows, macOS and Linux.
  <br>
  The core is <a href="https://github.com/Mrvibecodic/clod-core">Clod Core</a>, a patched fork of Mihomo;
  stock <a href="https://github.com/MetaCubeX/mihomo">Mihomo</a> is built in as the spare core.
  <br>
  A fork of <a href="https://github.com/clash-verge-rev/clash-verge-rev">Clash Verge Rev</a>.
</p>

<p align="center">
  Languages: <a href="../README.md">Русский</a> · <b>English</b>
  ·
  <a href="https://github.com/LibreGate/releases/releases">Download</a>
  ·
  <a href="../PRIVACY_POLICY.md">Privacy</a>
</p>

---

## What this is

Sign in to your LibreGate account (by email or through Telegram) or paste a subscription link,
press one button, and the computer is connected. Whatever the panel
says about the subscription (plan, expiry, traffic, logo, announcements, links to the account
page and support) is shown on the home screen.

The technical side of Clash Verge Rev — rules, connections, logs, config editors — is still
there: it lives in the advanced mode and the advanced settings.

<p align="center">
  <img src="./screenshots/home-simple.png" alt="Simple mode" width="260">
  <img src="./screenshots/servers.png" alt="Server selection" width="260">
  <img src="./screenshots/home-dark.png" alt="Dark theme" width="260">
</p>

## Features

* **One button.** Simple mode by default: connect, server, traffic and expiry. The advanced mode
  is switched on in Settings → General.
* **System proxy or TUN.** TUN captures the traffic of every program. On Windows the installer
  sets up the background service it needs, on Linux the package does, on macOS the app itself on
  first use.
* **The subscription loads even when the provider's domain is blocked.** First the way the
  subscription is set up in the client's properties (directly by default), then through the
  already running tunnel, then through the system proxy. The provider's spare address and a move
  to it are understood too.
* **Clear states.** "Subscription expired", "Out of traffic", "Device limit reached", "The
  provider sent no servers" — in words, not as an empty server list.
* **Expiry by the panel's clock.** A wrong clock on the computer does not shift it. When the
  subscription expires, it refreshes itself to show a renewal or the expired state right away
  (retrying with pauses if that fails).
* **The chosen server sticks** through latency tests, subscription updates and restarts.
  Favourite servers sit at the top of the list.
* **A failed update does not break the working profile.** A config the core rejects is not
  applied; the previous one stays. The exception is a device-limit refusal from the panel: then
  the previous servers are removed, otherwise the limit would not work.
* **Device limit.** The device id is stable across updates; the machine id itself and the
  computer name never leave the device. Sending it can be switched off.
* **Support report** with one button — without subscription addresses, tokens or browsing history.
* **Two cores.** [Clod Core](https://github.com/Mrvibecodic/clod-core) (the default) and stock
  Mihomo from MetaCubeX as the spare. Clod Core is our fork of stable Mihomo: the new
  utls v1.9.0-mod-meta TLS fingerprint library (Firefox 148, Safari 26.3); a node whose check
  stalled or broke off is checked again and marked dead only if it fails that too, and an unstable
  node loses to a stable one. Switched only by hand in Settings → Advanced settings → Clash Setting → "Clash
  Core"; each core updates from its own releases.
* **Updates itself.** The "Pre-release builds" switch in Settings → General adds alpha and beta
  versions; without it only stable releases arrive. It is on by default in pre-release builds.
* **Does not decide for the user.** The user's own settings beat the panel's hints; someone
  else's system proxy is left alone; an empty server group rejects traffic instead of letting it
  bypass the tunnel.

## Installation

Every build is on the [download page](https://github.com/LibreGate/releases/releases).

| System | What to download |
| --- | --- |
| Windows x64 | the `.exe` installer — installs the app, the TUN service and a firewall rule for the cores. There is also a portable `.zip`: it runs without installing but does not update itself — get new versions from the download page |
| macOS 11+ (Apple Silicon and Intel) | `.dmg` |
| Linux x86_64 | `.deb` or `.rpm`. On systemd systems the package registers the TUN service right away |

## Documentation

* [BUILDING_en.md](./BUILDING_en.md) — building from source.
* [RELEASING.md](./RELEASING.md) (Russian) — cutting a release.

## Building

In short: `pnpm install`, `pnpm prebuild`, `pnpm dev`. Details are in
[BUILDING_en.md](./BUILDING_en.md).

## Acknowledgements

LibreGate Connect is based on [Clod Clash](https://github.com/Mrvibecodic/clod-clash).

LibreGate Connect would not exist without these projects:

* [MetaCubeX/mihomo](https://github.com/MetaCubeX/mihomo) — the core everything runs on.
  [Clod Core](https://github.com/Mrvibecodic/clod-core), a patched fork of Mihomo, runs by
  default; the official binary is built in unchanged as the spare core.
* [clash-verge-rev/clash-verge-rev](https://github.com/clash-verge-rev/clash-verge-rev) —
  the application LibreGate Connect forks. The entire interface, profile handling, system proxy,
  TUN, service and tray are their work.
* [zzzgydi/clash-verge](https://github.com/zzzgydi/clash-verge) — the original Clash Verge
  this line of clients started from.
* [tauri-apps/tauri](https://github.com/tauri-apps/tauri) — the application framework.
* [Dreamacro/clash](https://github.com/Dreamacro/clash) — the ancestor of the core.
* [remnawave/panel](https://github.com/remnawave/panel) — the panel this fork targets; the
  base set of subscription headers comes from its implementation.

Components that ship with the application:

* [clash-verge-rev/clash-verge-service-ipc](https://github.com/clash-verge-rev/clash-verge-service-ipc)
  — the system service TUN cannot work without, and the protocol used to talk to it.
* [clash-verge-rev/sysproxy-rs](https://github.com/clash-verge-rev/sysproxy-rs),
  [tauri-plugin-mihomo](https://github.com/clash-verge-rev/tauri-plugin-mihomo),
  [clash-verge-logger](https://github.com/clash-verge-rev/clash-verge-logger) — the system proxy,
  the client for the core's API and the logger.
* [MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat) — the `country.mmdb`,
  `geosite.dat` and `geoip.dat` databases bundled with the app.
* [Kuingsmile/uwp-tool](https://github.com/Kuingsmile/uwp-tool) — `enableLoopback.exe` for UWP
  applications on Windows; the NSIS Simple Service Plugin in the installer.
* The interface is built on [React](https://react.dev), [MUI](https://mui.com),
  [Emotion](https://emotion.sh), [i18next](https://www.i18next.com),
  [Monaco Editor](https://microsoft.github.io/monaco-editor/), SWR, ahooks and dnd-kit.

Separately, to the projects whose product decisions and header sets we studied. We took no code
from them, only formats and approaches: [FlClash](https://github.com/chen08209/FlClash) and its
fork [FlClashX](https://github.com/pluralplay/FlClashX) — the interface-mode header synonym and
the "wanted versus actual" model for TUN; [koala-clash](https://github.com/coolcoala/koala-clash) —
the User-Agent format and reporting the OS edition instead of the machine name;
[Prizrak-Box](https://github.com/legiz-ru/Prizrak-Box) — the `#RRGGBB` colour markup in
announcements, the `global-mode` synonym and the server description from the subscription;
[dropweb](https://github.com/enkinvsh/dropweb) — the logo cache guards, redacting addresses in
logs and the support report.

The country flags in the server selector are the
[HatScripts/circle-flags](https://github.com/HatScripts/circle-flags) set (MIT). They ship with the
application locally (`src/public/flags`, the license text sits next to them): emoji flags do not
render on Windows, and a client that runs on a hostile network must not fetch them over the wire.

## License

GPL-3.0, same as Clash Verge Rev. See [LICENSE](../LICENSE).

LibreGate Connect is a modified version of
[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) `v2.5.2`. The modifications
were made in 2026; in the sources they carry a `clod:` marker, so what differs from upstream is
visible at a glance.

The country flags in `src/public/flags` are the
[HatScripts/circle-flags](https://github.com/HatScripts/circle-flags) set under the MIT license,
whose text sits next to them in [`src/public/flags/LICENSE`](../src/public/flags/LICENSE). The font
`src/assets/fonts/Twemoji.Mozilla.ttf` is Mozilla's build of
[Twemoji](https://github.com/jdecked/twemoji); Twemoji graphics are distributed under
[CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/), copyright Twitter, Inc. and other
contributors.
