# DihSeek

[![Join the DihSeek Discord](https://img.shields.io/badge/Join%20the%20Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.gg/sched)

A local-first, Discord-style desktop client that runs entirely in your browser. Accounts, servers, messages, and settings live on your device — there is no backend, no cloud sync, and no telemetry.

![DihSeek chat view](docs/screenshots/chat.png)

## Screenshots

| Profiles and badges | Channel permissions |
| --- | --- |
| ![Profile popout with founder badge and DihSeek+ badge](docs/screenshots/profile.png) | ![Per-channel role permissions with Inherit, Allow and Deny](docs/screenshots/permissions.png) |
| **Update notices** | **Welcome screen** |
| ![Centered update dialog with release notes](docs/screenshots/update-dialog.png) | ![DihSeek sign-in screen](docs/screenshots/login.png) |

## Features

- **Local accounts** with optional password protection and local security codes
- **Guest mode**, plus up to 2 local profiles on the free tier and 8 with DihSeek+
- **Servers and channels** with member lists, roles, invites, and moderation tools
- **Direct messages** and a friends view
- **Profile customization**: avatars, banners, name styles, badges, and accent colors
- **Themes**: Obsidian, Graphite, and Glass, with custom accents and optional snowfall
- **Gems, rewards, and profile badges**
- **Comfort options**: reduced motion, energy saver, and a responsive rounded shell

## Tech stack

- [React 19](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Vite 6](https://vite.dev/)
- Hand-written CSS with no UI framework

Persistence uses `localStorage` for app data and IndexedDB for media. There are no runtime dependencies beyond React and React DOM.

## Getting started

Requires Node.js 20 or newer with npm.

```bash
npm install
npm run dev
```

Open http://localhost:5173.

## Build

```bash
npm run build
npm run preview
```

The production build is written to `dist/`. Serve it over HTTP — opening `index.html` directly from the filesystem will not work because browsers block module scripts on `file://` URLs.

## Desktop app (Windows)

```bash
npm run desktop    # build and launch the desktop shell
npm run dist:win   # produce the installer and portable exe in release/
```

The Windows builds are published on the [Releases](https://github.com/Vivihi01/dihseek/releases) page. Installed builds check that page for new versions and can download and install them directly. Because releases moved to this repository, builds from 0.65.1 and earlier need one manual install of 0.65.2; later releases update from inside the app. They are unsigned, so Windows SmartScreen may ask you to confirm before running them. The desktop app stores its data separately from the browser version.

## Update notices

On launch after sign-in, the app checks the latest GitHub release of this repository. Installed Windows builds download a newer release in the background and install it from the notice, while portable and browser builds link to the release download. The notice stays compact so it does not cover chat. A bundled `updates.json` manifest remains the offline fallback: if the manifest lists a newer version, the notice shows its version, release notes, and install link. A missing or unreachable feed is ignored, so the app always starts normally.

The bundled manifest describes the build it ships with. To announce future releases to already-installed builds, host the same JSON somewhere public and set `VITE_UPDATE_MANIFEST_URL` when building, or store it in `localStorage` under `dihseek.updates.manifestUrl.v1`. The manifest shape is:

```json
{
  "latest": {
    "version": "0.65.2",
    "date": "Month DD, YYYY",
    "title": "Short release title",
    "notes": ["One change per line"],
    "downloadUrl": "https://github.com/Vivihi01/dihseek/releases/latest"
  }
}
```

Dismissed versions are remembered locally in `dihseek.updates.dismissed.v1`. In development, open `?updatePreview=1` to preview the "new version available" notice. Set `DISCORD_INVITE_URL` in `src/updates.ts` to make the notice's Discord chip a live link. The update check is the only optional network call and never includes account data.

## How your data works

- Everything is stored in the browser (`localStorage` and IndexedDB).
- Nothing is uploaded. Accounts, messages, and media never leave the device.
- Clearing site data removes accounts and attachments permanently.
- There is no password recovery: local accounts have no server to reset them.

## Project structure

```
src/
  components/   UI views, modals, and shared primitives
  styles/       global, app, login, and theme CSS
  data.ts       defaults, presets, and local account limits
  storage.ts    persisted state helpers
  mediaStore.ts IndexedDB media storage
  updates.ts    update manifest fetch and version comparison
  types.ts      shared TypeScript types
```

## Community

Questions, ideas, or just want to hang out? [Join the DihSeek Discord](https://discord.gg/sched).

## Disclaimer

DihSeek is an independent hobby project. It is not affiliated with, endorsed by, or connected to Discord.

## License

No license is included in this repository. The source is private, and all rights are reserved.
