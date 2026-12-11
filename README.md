# DihSeek

A local-first, Discord-style desktop client that runs entirely in your browser. Accounts, servers, messages, and settings live on your device — there is no backend, no cloud sync, and no telemetry.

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

The Windows builds are published on the [Releases](https://github.com/Vivihi01/dihseek/releases) page. They are unsigned, so Windows SmartScreen may ask you to confirm before running them. The desktop app stores its data separately from the browser version.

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
  types.ts      shared TypeScript types
```

## Disclaimer

DihSeek is an independent hobby project. It is not affiliated with, endorsed by, or connected to Discord.

## License

No license is included in this repository. The source is publicly viewable, but all rights are reserved.
