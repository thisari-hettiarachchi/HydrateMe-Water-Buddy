const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen, powerMonitor } = require('electron');
const path = require('path');
const fs = require('fs');

// Windows GPU compositing can turn a transparent overlay into a black rectangle.
// Configure software compositing before app readiness / window creation.
if (process.platform === 'win32') app.disableHardwareAcceleration();

// ---- Configuration -------------------------------------------------------
const INTERVAL_MIN = 45;      // normal cadence while the computer is awake
const SNOOZE_MIN = 10;        // "I'll come back in 10 mins"
const MAX_SNOOZES = 3;        // require a drink confirmation after three snoozes
const GREETING_DELAY_MS = 6000; // first hello after launch, so you can see it work

const WIN_WIDTH = 360;
const WIN_HEIGHT = 500;
const EDGE_MARGIN = 8;
// --------------------------------------------------------------------------

let win = null;
let nameWin = null;
let tray = null;
let ticker = null;
let nextReminderAt = 0; // epoch ms of the next due reminder
let paused = false;
let quietUntil = 0; // temporary quiet period, stored as an epoch timestamp
let snoozesThisRound = 0;
let remainingAtSuspend = null;
let selectedDisplayId = null;
let selectedCorner = 'bottom-right';
let userName = ''; // personalises the greeting; stored per-user, never in the repo

// ---- Per-user config (lives in the OS user-data folder, not this repo) ----
function configPath() {
  return path.join(app.getPath('userData'), 'config.json');
}
function loadConfig() {
  try {
    return JSON.parse(fs.readFileSync(configPath(), 'utf8'));
  } catch (e) {
    return {};
  }
}
function saveConfig(cfg) {
  try {
    fs.mkdirSync(path.dirname(configPath()), { recursive: true });
    fs.writeFileSync(configPath(), JSON.stringify(cfg, null, 2));
  } catch (e) {
    console.error('Failed to save config:', e);
  }
}

function savePlacement() {
  const cfg = loadConfig();
  cfg.displayId = selectedDisplayId;
  cfg.corner = selectedCorner;
  saveConfig(cfg);
}

const TICK_MS = 30000; // re-check every 30s — short so it survives sleep/wake

/**
 * Runs on a short repeating timer. Because it only ever checks the *current*
 * wall-clock (never a single long countdown), reminders keep working after the
 * laptop sleeps and wakes — a long setTimeout would silently go stale.
 */
function tick() {
  if (quietUntil && Date.now() >= quietUntil) {
    quietUntil = 0;
    nextReminderAt = Date.now() + INTERVAL_MIN * 60000;
    updateTrayTooltip();
    rebuildTrayMenu();
  }
  if (quietUntil > Date.now()) return;
  if (paused || !win) return;
  if (win.isVisible()) return; // a reminder is already on screen
  if (Date.now() >= nextReminderAt) triggerReminder();
}

function startScheduler() {
  if (ticker) clearInterval(ticker);
  ticker = setInterval(tick, TICK_MS);
}

function positionWindow() {
  const displays = screen.getAllDisplays();
  let display = displays.find((item) => String(item.id) === String(selectedDisplayId));
  if (!display) {
    display = screen.getPrimaryDisplay();
    selectedDisplayId = display.id;
    savePlacement();
  }

  const { x: areaX, y: areaY, width, height } = display.workArea;
  const onLeft = selectedCorner.endsWith('left');
  const onTop = selectedCorner.startsWith('top');
  const x = onLeft ? areaX + EDGE_MARGIN : areaX + width - WIN_WIDTH - EDGE_MARGIN;
  const y = onTop ? areaY + EDGE_MARGIN : areaY + height - WIN_HEIGHT - EDGE_MARGIN;
  win.setBounds({ x, y, width: WIN_WIDTH, height: WIN_HEIGHT });
}

function triggerReminder() {
  if (paused || quietUntil > Date.now() || !win) return;

  nextReminderAt = Date.now() + INTERVAL_MIN * 60000; // schedule the next nudge
  updateTrayTooltip();

  // Re-read the name each time so a failed/early startup read can't strand the
  // session name-less (config lives on the roaming profile, which may not be
  // ready the instant auto-start launches at login).
  userName = (loadConfig().name || '').trim();

  positionWindow();
  win.showInactive(); // appear without stealing keyboard focus
  win.setAlwaysOnTop(true, 'screen-saver');
  win.webContents.send('reminder:show', {
    name: userName,
    snoozesLeft: Math.max(0, MAX_SNOOZES - snoozesThisRound),
  });
}

function updateTrayTooltip() {
  if (!tray) return;
  if (quietUntil > Date.now()) {
    const mins = Math.max(1, Math.ceil((quietUntil - Date.now()) / 60000));
    tray.setToolTip(`HydrateMe — quiet for ${mins} min`);
    return;
  }
  if (paused) {
    tray.setToolTip('HydrateMe — paused');
    return;
  }
  const mins = Math.max(0, Math.round((nextReminderAt - Date.now()) / 60000));
  tray.setToolTip(`HydrateMe — next nudge in ~${mins} min`);
}

function createWindow() {
  win = new BrowserWindow({
    width: WIN_WIDTH,
    height: WIN_HEIGHT,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    fullscreenable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      // The reminder must keep animating even when the user never focuses it.
      backgroundThrottling: false,
    },
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  // Page visibility also changes for occlusion; only an actual hide stops playback.
  win.on('hide', () => win.webContents.send('reminder:hidden'));

  // Closing the window just hides the pet; quit from the tray.
  win.on('close', (e) => {
    if (!app.isQuiting) {
      e.preventDefault();
      win.hide();
    }
  });
}

function openNameWindow() {
  if (nameWin) {
    nameWin.focus();
    return;
  }
  nameWin = new BrowserWindow({
    width: 380,
    height: 240,
    title: 'Your name',
    resizable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: false,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  nameWin.setMenuBarVisibility(false);
  nameWin.loadFile(path.join(__dirname, 'renderer', 'name.html'));
  nameWin.on('closed', () => {
    nameWin = null;
  });
}

function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'tray.png');
  let icon = nativeImage.createFromPath(iconPath);
  if (icon.isEmpty()) icon = nativeImage.createEmpty();

  tray = new Tray(icon);
  rebuildTrayMenu();
  tray.setToolTip('HydrateMe');
  tray.on('click', () => triggerReminder());
}

function rebuildTrayMenu() {
  const template = [
    { label: 'Drink now 💧', click: () => triggerReminder() },
    {
      label: userName ? `Set your name… (${userName})` : 'Set your name…',
      click: () => openNameWindow(),
    },
    {
      label: 'Pause reminders',
      type: 'checkbox',
      checked: paused,
      click: (item) => {
        paused = item.checked;
        if (paused) {
          if (win) win.hide();
        } else {
          nextReminderAt = Date.now() + INTERVAL_MIN * 60000;
        }
        updateTrayTooltip();
      },
    },
    {
      label: 'Quiet time',
      submenu: [
        { label: 'For 30 minutes', click: () => setQuietTime(30) },
        { label: 'For 1 hour', click: () => setQuietTime(60) },
        { label: 'For 2 hours', click: () => setQuietTime(120) },
        { type: 'separator' },
        {
          label: 'Resume reminders now',
          enabled: quietUntil > Date.now(),
          click: () => endQuietTime(),
        },
      ],
    },
    {
      label: 'Buddy position',
      submenu: [
        {
          label: 'Display',
          submenu: screen.getAllDisplays().map((display, index) => {
            const { width, height } = display.bounds;
            const displayName = display.label || `Display ${index + 1}`;
            return {
              label: `${displayName} (${width}×${height})`,
              type: 'radio',
              checked: String(display.id) === String(selectedDisplayId),
              click: () => setDisplay(display.id),
            };
          }),
        },
        {
          label: 'Corner',
          submenu: [
            ['bottom-left', 'Bottom left'],
            ['bottom-right', 'Bottom right'],
          ].map(([corner, label]) => ({
            label,
            type: 'radio',
            checked: selectedCorner === corner,
            click: () => setCorner(corner),
          })),
        },
      ],
    },
  ];

  // In the installed build, offer a native "start with Windows" toggle.
  // (In dev, use `npm run autostart:enable` instead.)
  if (app.isPackaged) {
    let openAtLogin = false;
    try {
      openAtLogin = app.getLoginItemSettings().openAtLogin;
    } catch (e) {
      /* not supported on this platform */
    }
    template.push({
      label: 'Start at login',
      type: 'checkbox',
      checked: openAtLogin,
      click: (item) => {
        app.setLoginItemSettings({ openAtLogin: item.checked });
      },
    });
  }

  template.push(
    { type: 'separator' },
    {
      label: 'Quit HydrateMe',
      click: () => {
        app.isQuiting = true;
        app.quit();
      },
    }
  );

  tray.setContextMenu(Menu.buildFromTemplate(template));
}

function setQuietTime(minutes) {
  quietUntil = Date.now() + minutes * 60000;
  if (win) win.hide();
  updateTrayTooltip();
  rebuildTrayMenu();
}

function endQuietTime() {
  quietUntil = 0;
  nextReminderAt = Date.now() + INTERVAL_MIN * 60000;
  updateTrayTooltip();
  rebuildTrayMenu();
}

function setDisplay(displayId) {
  selectedDisplayId = displayId;
  savePlacement();
  if (win) positionWindow();
  rebuildTrayMenu();
}

function setCorner(corner) {
  selectedCorner = corner;
  savePlacement();
  if (win) positionWindow();
  rebuildTrayMenu();
}

// ---- IPC from the renderer ----------------------------------------------
ipcMain.on('reminder:yes', () => {
  snoozesThisRound = 0;
  nextReminderAt = Date.now() + INTERVAL_MIN * 60000;
});
ipcMain.on('reminder:snooze', () => {
  if (snoozesThisRound >= MAX_SNOOZES) return;
  snoozesThisRound++;
  nextReminderAt = Date.now() + SNOOZE_MIN * 60000;
});
ipcMain.on('reminder:hide', () => {
  if (win) win.hide();
});

ipcMain.handle('name:get', () => userName);
ipcMain.handle('name:save', (_e, value) => {
  userName = String(value || '').trim().slice(0, 24);
  const cfg = loadConfig();
  cfg.name = userName;
  saveConfig(cfg);
  if (tray) rebuildTrayMenu(); // reflect the new name in the tray label
  return userName;
});
ipcMain.on('name:close', () => {
  if (nameWin) nameWin.close();
});
// --------------------------------------------------------------------------

// Only allow a single running instance.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => triggerReminder());

  app.whenReady().then(() => {
    const cfg = loadConfig();
    userName = (cfg.name || '').trim();
    selectedDisplayId = cfg.displayId ?? screen.getPrimaryDisplay().id;
    if (['bottom-left', 'bottom-right'].includes(cfg.corner)) {
      selectedCorner = cfg.corner;
    }
    createWindow();
    createTray();
    startScheduler();

    // Say hello shortly after launch at any time of day.
    nextReminderAt = Date.now() + GREETING_DELAY_MS;
    setTimeout(tick, GREETING_DELAY_MS + 300);

    // Preserve the remaining reminder delay across sleep; sleeping time does not count.
    try {
      powerMonitor.on('suspend', () => {
        remainingAtSuspend = Math.max(0, nextReminderAt - Date.now());
      });
      powerMonitor.on('resume', () => {
        if (remainingAtSuspend !== null) {
          nextReminderAt = Date.now() + remainingAtSuspend;
          remainingAtSuspend = null;
        }
        tick();
      });
      powerMonitor.on('unlock-screen', tick);
    } catch (e) {
      /* powerMonitor unavailable on this platform */
    }

    screen.on('display-added', () => rebuildTrayMenu());
    screen.on('display-removed', (_event, removedDisplay) => {
      if (String(removedDisplay.id) === String(selectedDisplayId)) {
        selectedDisplayId = screen.getPrimaryDisplay().id;
        savePlacement();
        if (win) positionWindow();
      }
      rebuildTrayMenu();
    });
  });
}

// Keep running in the tray even with no visible window.
app.on('window-all-closed', () => {});
