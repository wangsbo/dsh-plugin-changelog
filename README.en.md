# Plugin changelog (dsh-plugin-changelog)

A community plugin for DeepSeek Harness: open any installed plugin's detail page to see what changed in each release, without leaving the app.

## Preview

**Hover menu in the header**: hover or click the Changelog button to open a scrollable panel above it with the changes from the installed version to the latest one.

![Changelog hover menu](docs/screenshots/hover-menu.png)

**Changelog section at the bottom of the detail page**: shows the notes for the installed version; when no entry exists for that exact version, it says so and shows the most recent entry instead.

![Changelog section](docs/screenshots/section.png)

## Features

- **Changelog section**: added at the bottom of every installed plugin's detail page. When a newer version is available, it lists every version between the installed and latest versions (for example v1.0.8 → v1.0.10 shows 1.0.10 and 1.0.9).
- **Hover menu**: a Changelog button beside Disable / Uninstall opens a scrollable popover on hover or click; move into the panel to keep reading, press Esc or click outside to close (Esc returns focus to the button).
- **Automatic sources**: the installed package or npm package `CHANGELOG.md`, the repository `CHANGELOG.md` (jsDelivr GitHub cdn / fastly / gcore, `gh-proxy.com`, `ghproxy.net`, `gh.ddlc.top`, then `raw.githubusercontent.com`), and GitHub Releases (the same three mirrors, then `api.github.com`); npm files fall back across jsDelivr, unpkg and npmmirror. Candidate sources race in parallel: the first success is shown immediately while the other requests keep running in the background and only record their timing. Successful sources are ranked by EWMA latency and failures enter an exponential cooldown (30 s up to 10 min); there is no separate proactive background probing. Chinese / English UI picks the matching changelog file and release-note section.
- **Honest fallbacks**: a plugin without any notes shows “No changelog available” with a GitHub link; when the installed version has no entry, a clear notice explains that the most recent entry is shown.
- Follows the DSH language (Chinese / English), uses DSH theme tokens for light and dark themes, and renders notes as plain text / basic Markdown without executing remote HTML.

## Where to look

Plugins → Installed → open any plugin's detail page:

1. Header action row: **Changelog** button (opens the hover menu).
2. Bottom of the page: **Changelog** section (shown automatically).

## Install

Inside the app: Plugins → Add plugin → enter `dsh-plugin-changelog` (or pick the local directory).

```sh
dsh plugin --profile web add dsh-plugin-changelog
```

The Desktop app uses its own profile (`desktop`); install through the in-app Add plugin flow there.

## Compatibility

- `engines.dsh: ^0.4.0-rc.2`; tested on DeepSeek Harness 0.4.0-rc.2 (Windows Desktop).
- Uses only the public `plugins.detail.section` and `plugins.detail.actions` slots; no built-in module is replaced.

## Permissions and data

- Declared capabilities: `fs:read` (installed package directories and the profile's `.npmrc`), `network:egress` (npm registry / CDNs / GitHub), `network:ingress` (same-origin `/api/dsh-plugin-changelog/notes` route).
- Public data only; no token, cookie or secret is read or sent. Plugins are never modified and no install or update is triggered.
- The route requires an authenticated same-origin request; results are cached in Host memory for 10 minutes.
- This plugin shows release notes (changelogs), not the pnpm operation logs under `.plugin-manager/logs/operation-*/pnpm.log`.

## Known limits

- Plugins without public notes or a committed `CHANGELOG.md` cannot show changes; private npm packages only fall back to a local changelog.
- Repo changelogs may be ahead of or behind the published npm version.
- Other DSH UI languages fall back to English.

## License

MIT