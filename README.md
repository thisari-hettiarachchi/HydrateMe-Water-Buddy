<img width="1672" height="941" alt="HydrateMe" src="https://github.com/user-attachments/assets/7200dc0b-b7dd-4434-95db-b8edbc6ec930" />

## HydrateMe

HydrateMe is a small Windows desktop companion that nudges you to drink water. An animated buddy appears on your desktop, asks whether you drank, and celebrates when you confirm. The app stays in the system tray between reminders.

## Features

- Reminders every 45 minutes at any time of day while the app is running and the computer is awake.
- A short greeting shortly after launch.
- **YES, I DRANK** confirmation with a celebration animation, or a 10-minute snooze.
- Snoozing is limited to three times in a row; after that, the next reminder asks for a drink confirmation. Confirming a drink resets the snooze count.
- Tray controls to trigger a reminder immediately, pause reminders, set your name, or quit.
- Timed quiet periods of 30 minutes, 1 hour, or 2 hours, with an option to resume early.
- Choose a connected display and its bottom-left or bottom-right corner for the buddy; the selection is saved locally and falls back to the primary display if disconnected.
- Optional start-at-login switch in the packaged Windows app.
- Reminders are checked again after the computer resumes or the screen unlocks.
- Name preference is saved in the operating system's per-user application data folder.
- Local video clips are drawn onto a transparent canvas with the green background removed at runtime.

## Requirements

- Windows 10 or later is the intended platform.
- Node.js and npm for running from source or building the installer.

## Run from source

```sh
npm install
npm start
```

HydrateMe runs in the system tray. Right-click its tray icon for controls; clicking the icon triggers a reminder. Close the reminder window to hide it. Choose **Quit HydrateMe** from the tray menu to exit.

## Build the Windows installer

```sh
npm install
npm run dist
```

The NSIS installer is written to `dist/`. It offers installation directory selection and creates Start Menu and desktop shortcuts.

## Development commands

| Command | Purpose |
| --- | --- |
| `npm start` | Launch the app with Electron |
| `npm run dist` | Build the Windows NSIS installer |
| `npm run autostart:enable` | Enable Windows startup for the development app |
| `npm run autostart:disable` | Disable Windows startup for the development app |

## Project layout

```text
main.js                 Electron main process, reminder schedule, tray and windows
preload.js              Narrow, context-isolated bridge for renderer IPC
renderer/               Reminder UI, animation playback and name dialog
Videos/                 Local animation clips used by the companion
assets/                 Tray and character image assets
scripts/                Icon, GIF and development auto-start helpers
```

The reminder interval (45 minutes) and snooze interval (10 minutes) are currently constants in `main.js`. Sleep pauses the reminder countdown; it resumes with the remaining time when the computer wakes. The animation clip mapping and green-screen removal are in `renderer/video-buddy.js`.

## Privacy

The display name is stored locally in Electron's per-user `userData/config.json`. The app does not require an account or a network connection for its reminder and animation features. The name dialog currently loads Google Fonts when internet access is available and falls back to system fonts otherwise.

## License

MIT. See the repository's license file for terms.


For a practical next step, configurable active days and a simple local daily progress view would add useful control without changing the app's lightweight desktop-companion feel.
