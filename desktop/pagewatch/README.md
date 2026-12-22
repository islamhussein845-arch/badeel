# PageWatch

A personal, local page-change monitor for Windows. Light and dark dot-matrix UI inspired by Nothing OS (unaffiliated), Windows notifications, no account.
Fonts: Doto, Geist and Geist Mono (SIL Open Font License, see `ui/fonts`).

## Run the packaged app
Unzip `PageWatch-win32-x64.zip`, open the folder, run `PageWatch.exe`. Closing the window keeps it in the tray.

## Build from source (Node.js 22+)
    npm install
    npm start
    npm run build

Alerts are Windows notifications. If none appear, check Settings > System > Notifications (PageWatch on, Do not disturb off), or turn on "Extra on-screen popup".

Data is stored in `%APPDATA%\PageWatch\pagewatch.json`. PDF monitoring and email alerts are not included.

## Personal fonts and sound
`ui/personal/` is ignored by git. Put your own licensed font files (names in `ui/fonts.js`) and `sound.mp3` there before `npm run build`; without them the free fonts and the built-in chime are used.
