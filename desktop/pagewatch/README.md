# PageWatch

A personal, local page-change monitor for Windows. Dark UI, popup alerts, no account.

## Run the packaged app
Unzip `PageWatch-win32-x64.zip`, open the folder, run `PageWatch.exe`. Closing the window keeps it in the tray.

## Build from source (Node.js 22+)
    npm install
    npm start
    npm run build

Data is stored in `%APPDATA%\PageWatch\pagewatch.json`. PDF monitoring and email alerts are not included.
