<img src="ui/brand/blinkless-wordmark-black.svg" alt="Blinkless" width="260">

A personal, local page-change monitor for Windows. Light and dark dot-matrix UI inspired by Nothing OS (unaffiliated), Windows notifications, no account.
Fonts: Doto, Geist and Geist Mono (SIL Open Font License, see `ui/fonts`).

## Run the packaged app
Unzip `Blinkless-win32-x64.zip`, open the folder, run `Blinkless.exe`. Closing the window keeps it in the tray.

## Build from source (Node.js 22+)
    npm install
    npm start
    npm run build

Alerts are Windows notifications. If none appear, check Settings > System > Notifications (Blinkless on, Do not disturb off), or turn on "Extra on-screen popup".

A failed check is retried twice, a minute apart. If it still fails you get one alert, and one more when the page works again. If a site blocks the check or asks "are you human?", that is shown as blocked, never as a change, and the site is checked less often. Checks wait while the PC has no internet.

Data is stored in `%APPDATA%\Blinkless\pagewatch.json` (or `%APPDATA%\PageWatch` if you used it under its old name). PDF monitoring and email alerts are not included.

## Personal fonts and sound
`ui/personal/` is ignored by git. Put your own licensed font files (names in `ui/fonts.js`) and `sound.mp3` there before `npm run build`; without them the free fonts and the built-in chime are used.
