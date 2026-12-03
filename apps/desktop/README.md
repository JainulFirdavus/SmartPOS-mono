# Smart POS desktop app

The app for the restaurant's own machines: the POS counter, a self-ordering kiosk, the kitchen display, the order (pickup) display and the customer display. It opens the same Smart POS web app from your server, and adds what a browser cannot do:

| | In a browser | In the desktop app |
|---|---|---|
| Receipts | Print dialog, or Bluetooth / USB permission each time | Straight to the receipt printer, no dialog |
| Kitchen tickets | Only from the server to a network printer | Also from this POS to its own kitchen printer |
| Cash drawer | Only through a network printer | Opens through the receipt printer (cash sales and "no sale") |
| Kiosk | Guests can leave the page | **Kiosk lock**: full screen, cannot be closed or left without the admin PIN |
| After a restart | Someone opens the browser | **Starts with the computer** and opens its screen |
| Network drop | Browser error page | "Reconnecting…" screen that retries every 10 s |
| Customer display | A second device, paired separately | **Second monitor** on the same POS computer, joins the POS by itself |

Nothing about the server changes: the desktop app is just another device. Pair it under **Restaurant portal → Devices** like any screen.

## Run it (development)

From the repository root, with the web app running (`npm run dev`):

```bash
npm run dev:desktop
```

The first time, a settings window asks for:
- **Smart POS address**: the address you open in the browser, e.g. `https://pos.example.com`, or the restaurant server's LAN address, e.g. `http://192.168.1.20:3100`.
- **This device shows**: POS, kiosk, kitchen display, order display, customer display or restaurant portal.
- **Kiosk lock / start with the computer / admin PIN.** The kiosk lock needs a PIN so staff can get back in.
- **Printers**:
  - *Network printer*: IP and port (usually 9100).
  - *Printer installed on this computer*: a printer installed in macOS / Windows.
  - Each printer has **Print test page**; the receipt printer also has **Open cash drawer**.

Open the settings again any time with **Ctrl+Shift+,** (Windows) or **⌘⇧,** (Mac). It also works under the kiosk lock, where it asks for the PIN. On the POS, **Menu → Device settings** opens them too.

Several screens on one computer (or a test copy): give each its own settings folder:

```bash
SMARTPOS_PROFILE=~/smartpos-kitchen npm run dev:desktop
```

## Build installers

```bash
npm run dist:mac -w @rp/desktop
```

```bash
npm run dist:win -w @rp/desktop
```

Installers are written to `apps/desktop/dist-installers` (`.dmg` for macOS, `.exe` for Windows). Build the Windows installer on Windows, or on a Mac with Wine installed. Put your icons in `apps/desktop/build/icon.icns` and `build/icon.ico`.

For shops, sign the installers (an Apple Developer ID on macOS, a code-signing certificate on Windows). Otherwise the operating system warns that the app is from an unknown developer.

## Printing details

- The web app builds the ESC/POS bytes (receipts, kitchen tickets, the drawer pulse) with the same code the server uses (`packages/shared/escpos`). The desktop app only delivers them.
- **Network printer** (IP:9100): receipts, kitchen tickets and the cash drawer all work on every operating system.
- **Printer installed on macOS / Linux**: sent unchanged through CUPS (`lp -o raw`), so receipts, kitchen tickets and the drawer all work.
- **Printer installed on Windows**:
  - Receipts print as a page through the printer driver, silently, with no dialog.
  - Raw kitchen tickets and the drawer pulse need a network printer, or turn on "open drawer" in the driver.
- Inside the desktop app the POS chooses **This computer** as its printer automatically. Staff can still switch under **Menu → Receipt printer on this device**.
- Kitchen tickets print from the POS only when this computer has a kitchen printer set up and the restaurant's own kitchen printing is not set to the server's network printer. That way a ticket never prints twice.

## How it is built

```
src/
  main.ts                  start-up: one copy per profile, keeps the screen awake, first-run settings
  profile.ts               SMARTPOS_PROFILE: where settings are kept
  config.ts                device settings (server, screen, kiosk lock, printers, PIN) and screen paths
  state.ts                 open windows and settings while running
  ipc.ts                   what the web page and the settings page may ask for (checked by sender)
  windows/
    main-window.ts         the screen, kiosk lock, settings shortcut
    customer-display.ts    second-monitor customer display with its own sign-in
    settings-window.ts     the settings window
    guard.ts               stays on your server; other links open in the browser (or are blocked when locked)
    offline.ts             "Reconnecting…" page when the server cannot be reached
  printing/
    raw-printer.ts         ESC/POS to a network printer (TCP) or an installed printer (CUPS)
    print-service.ts       picks the receipt / kitchen printer; Windows page printing
    test-page.ts           test page and drawer pulse for the settings window
  preload/
    app-preload.ts         window.smartpos for the web app
    settings-preload.ts    window.desktopSettings for the settings page
static/                    settings page and offline page (plain HTML, CSS, JS)
```

The web app side is `apps/web/src/services/desktop.ts` (the bridge) plus the `desktop` printer mode in `apps/web/src/services/printing`.
