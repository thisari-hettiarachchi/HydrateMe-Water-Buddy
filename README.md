<img width="1672" height="941" alt="HydrateMe" src="https://github.com/user-attachments/assets/7200dc0b-b7dd-4434-95db-b8edbc6ec930" />

# 💧 HydrateMe – Your Friendly Desktop Hydration Companion

HydrateMe is a lightweight Windows desktop companion designed to help you stay hydrated throughout the day. A cute animated buddy appears on your desktop, gently reminds you to drink water, and celebrates every time you confirm you've had a drink. 🥤

Running quietly in the system tray, HydrateMe makes building healthy hydration habits simple, fun, and effortless.

## ✨ Features

- ⏰ **Smart Hydration Reminders** – Get gentle reminders every 45 minutes, at any time of day, while the app is running and your computer is awake.
- 👋 **Welcome Greeting** – Receive a friendly greeting shortly after launching the application.
- 🎉 **Interactive Drink Confirmation** – Click **YES, I DRANK** to confirm your water intake and enjoy a celebration animation.
- 😴 **Smart Snooze System** – Postpone reminders for 10 minutes, with a maximum of three consecutive snoozes. After that, the next reminder requires confirmation.
- 🔄 **Automatic Reset** – Confirming a drink resets the consecutive snooze counter.
- 🖥️ **System Tray Integration** – Access essential controls directly from the system tray:
  - Trigger a reminder immediately.
  - Pause or resume reminders.
  - Set or update your display name.
  - Quit the application.
- 🌙 **Quiet Hours** – Temporarily pause reminders for 30 minutes, 1 hour, or 2 hours, with the option to resume earlier.
- 📍 **Multi-Display Support** – Choose a connected monitor and position your hydration buddy in its bottom-left or bottom-right corner.
- 💾 **Persistent Preferences** – Save display preferences and your name locally, with automatic fallback to the primary display if the selected monitor is disconnected.
- 🚀 **Start at Login** – Optionally launch HydrateMe automatically when Windows starts (packaged application).
- 🔔 **Smart Resume Detection** – Recheck reminders when your computer wakes from sleep or the screen is unlocked.
- 🎬 **Animated Desktop Buddy** – Play local video clips on a transparent canvas, with green-screen removal applied at runtime.

## 🛠️ Built With

- **Electron** – Cross-platform desktop application framework.
- **Node.js** – JavaScript runtime.
- **HTML, CSS & JavaScript** – User interface and application logic.
- **Electron IPC** – Secure communication between the main and renderer processes.

## 📋 Requirements

- 🪟 Windows 10 or later.
- 📦 Node.js and npm for running from source or building the installer.

## 🚀 Getting Started

### 1. Clone the Repository

```bash
git clone <repository-url>
cd HydrateMe
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Launch the Application

```bash
npm start
```

HydrateMe will run in the system tray.

- **Right-click** the tray icon to access application controls.
- **Left-click** the tray icon to trigger a reminder.
- Close the reminder window to hide it.
- Select **Quit HydrateMe** from the tray menu to completely exit the application.

## 📦 Build the Windows Installer

Create a distributable Windows installer using:

```bash
npm install
npm run dist
```

The generated NSIS installer will be available inside the `dist/` directory.

**Installer features:**
- Custom installation directory selection.
- Start Menu shortcut creation.
- Desktop shortcut creation.

## 🧑‍💻 Development Commands

| Command | Description |
|---|---|
| `npm start` | Launch HydrateMe using Electron |
| `npm run dist` | Build the Windows NSIS installer |
| `npm run autostart:enable` | Enable Windows startup for the development app |
| `npm run autostart:disable` | Disable Windows startup for the development app |

## 📁 Project Structure

```text
HydrateMe/
│
├── main.js                 # Electron main process, reminders, tray and windows
├── preload.js              # Secure renderer-to-main IPC bridge
│
├── renderer/                # Reminder UI, animations and name dialog
│
├── Videos/                  # Local animation clips
├── assets/                  # Tray icons and character images
├── scripts/                 # Icon, GIF and auto-start utilities
│
├── package.json
└── README.md
```

## ⚙️ Configuration & Implementation Notes

- The reminder interval (**45 minutes**) and snooze interval (**10 minutes**) are currently defined as constants in `main.js`.
- The reminder countdown pauses while the computer is asleep and resumes with the remaining time after wake-up.
- Animation clip mapping and green-screen removal are implemented in `renderer/video-buddy.js`.
- User preferences are stored locally in Electron's per-user application data directory.

## 🔒 Privacy

Your privacy matters!

- No account registration is required.
- No internet connection is needed for core reminder and animation features.
- Your display name is stored locally in `userData/config.json`.
- No personal hydration data is transmitted to an external server.
- The name dialog optionally loads Google Fonts when an internet connection is available, with system fonts as a fallback.

## 🗺️ Future Improvements

Some ideas for making HydrateMe even better:

- 📅 Configurable active days and reminder schedules.
- 📊 A simple daily hydration progress tracker.
- 🥛 Customizable daily water intake goals.
- 🎨 More animated buddies and customization options.

## 📄 License

This project is licensed under the **MIT License**. See the `LICENSE` file for details.

---

<div align="center">

### 💙 Stay Hydrated. Stay Healthy. Stay Happy!

**A little reminder can make a big difference.** 💧

Made with ❤️ to build healthier daily habits.

</div>
