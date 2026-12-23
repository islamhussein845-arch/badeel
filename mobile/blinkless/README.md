# Blinkless for Android and iPhone

Watches web pages on the phone itself, and can optionally show and control the monitors of the desktop app in `desktop/blinkless` over the same Wi-Fi. No outside service is involved.

```bash
flutter pub get
python3 tool/personal.py   # optional: copies your own fonts and sound, which are not in the repository
flutter test
flutter build apk --release --target-platform android-arm64
```

- Release signing reads `android/key.properties` (not in the repository). Without it, the debug key is used. Android only installs an update signed with the same key.
- iPhone: open `ios/Runner.xcworkspace` in Xcode on a Mac, pick your team, and run.
- `test/pc_test.dart` runs the phone app against a running desktop app when `PC_CODE`, `PAGE` and `SHOTS` are set. It is skipped otherwise.
- With the app closed, phones check about every 15 minutes at best. "Stay on" (Android) checks on time.
