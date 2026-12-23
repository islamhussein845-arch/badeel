import 'dart:io';

import 'package:material_ui/material_ui.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../logic/app.dart';
import '../logic/background.dart';
import '../logic/checker.dart';
import '../logic/notify.dart';
import 'editor.dart';
import 'look.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen(this.app, {super.key});
  final Blinkless app;

  Future<void> _connect(BuildContext context) async {
    final code = await Navigator.push<String>(context, MaterialPageRoute(builder: (_) => const ScanScreen()));
    if (code == null || !context.mounted) return;
    say(context, 'Connecting to your PC');
    if (await attempt(context, () => app.pair(code)) && context.mounted) {
      say(context, 'Connected to ${app.pc!.link.name}');
      Navigator.pop(context);
    }
  }

  Future<void> _live(BuildContext context, bool on) async {
    final problem = await setLive(on);
    app.set({'live': on && problem == null});
    if (problem != null && context.mounted) say(context, problem);
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: app,
    builder: (context, _) {
      final ink = Tone.of(context), s = app.store.settings, pc = app.pc;
      Widget group(String title, List<Widget> kids) => Padding(
        padding: const EdgeInsets.only(bottom: 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(padding: const EdgeInsets.only(left: 4, bottom: 8), child: Label(title)),
            Tile(
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: kids),
            ),
          ],
        ),
      );
      return Scaffold(
        body: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 8),
                child: Row(
                  children: [
                    RoundButton('back', 'Back', () => Navigator.pop(context)),
                    const SizedBox(width: 14),
                    Text('Settings', style: ink.title(24)),
                  ],
                ),
              ),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
                  children: [
                    group('Your PC', [
                      Text(pc == null ? 'Optional' : 'Connected to ${pc.link.name}', style: ink.strong()),
                      const SizedBox(height: 4),
                      Text(
                        pc == null
                            ? 'See and control the monitors on your PC, and get its alerts here. In Blinkless on the PC, open Settings, turn on Connect phone, then scan the code.'
                            : 'Works while this phone is on the same Wi-Fi. Alerts from the PC wait until you are back.',
                        style: ink.body(ink.muted, 14),
                      ),
                      const SizedBox(height: 14),
                      Align(
                        alignment: Alignment.centerLeft,
                        child: pc == null
                            ? Pill('Connect to PC', icon: 'scan', look: Look.primary, onTap: () => _connect(context))
                            : Pill(
                                'Disconnect',
                                icon: null,
                                look: Look.danger,
                                onTap: () async {
                                  if (await confirm(context, 'Disconnect from ${pc.link.name}?', 'Disconnect', mood: 'sad')) app.unpair();
                                },
                              ),
                      ),
                    ]),
                    group('This phone', [
                      Toggle('Alert sound', null, s['sound'] != false, (v) => app.set({'sound': v})),
                      Toggle('Pause all monitors', 'Only the ones on this phone', s['paused'] == true, (v) => app.set({'paused': v})),
                      if (Platform.isAndroid)
                        Toggle(
                          'Stay on',
                          'Checks on time with the app closed, and brings PC alerts within seconds. Shows a small permanent notification and uses more battery.',
                          s['live'] == true,
                          (v) => _live(context, v),
                        ),
                      const SizedBox(height: 8),
                      Align(
                        alignment: Alignment.centerLeft,
                        child: Pill(
                          'Test alert',
                          icon: null,
                          onTap: () => attempt(context, () async {
                            if (!await askToNotify()) throw const FormatException('Notifications are off for Blinkless. Turn them on in your phone\'s settings.');
                            await app.notify(Alert(title: 'Test alert', body: 'Alerts are working on this phone.', mood: 'wink'));
                          }),
                        ),
                      ),
                    ]),
                    group('Look', [
                      Row(
                        children: [
                          for (final (key, name) in [('system', 'System'), ('light', 'Light'), ('dark', 'Dark')])
                            Expanded(
                              child: Padding(
                                padding: const EdgeInsets.symmetric(horizontal: 3),
                                child: Semantics(
                                  selected: s['theme'] == key,
                                  child: Pill(name, icon: null, look: s['theme'] == key ? Look.primary : Look.plain, onTap: () => app.set({'theme': key})),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ]),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
    },
  );
}

class ScanScreen extends StatefulWidget {
  const ScanScreen({super.key});
  @override
  State<ScanScreen> createState() => _ScanScreenState();
}

class _ScanScreenState extends State<ScanScreen> {
  bool _found = false;
  void _use(String? code) {
    if (_found || code == null || !code.startsWith('blinkless://')) return;
    _found = true;
    Navigator.pop(context, code);
  }

  @override
  Widget build(BuildContext context) {
    final ink = Tone.of(context);
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
              child: Row(
                children: [
                  RoundButton('back', 'Cancel', () => Navigator.pop(context)),
                  const SizedBox(width: 14),
                  Text('Connect to PC', style: ink.title(24)),
                ],
              ),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(24),
                  child: MobileScanner(
                    onDetect: (c) => _use(c.barcodes.firstOrNull?.rawValue),
                    errorBuilder: (_, _) => Container(
                      color: ink.tile,
                      alignment: Alignment.center,
                      padding: const EdgeInsets.all(24),
                      child: Text('The camera is not available. Allow it for Blinkless in your phone\'s settings.', textAlign: TextAlign.center, style: ink.body()),
                    ),
                  ),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(20),
              child: Text('On your PC: Blinkless, Settings, Connect phone. Then point the camera at the code.', textAlign: TextAlign.center, style: ink.body(ink.muted)),
            ),
          ],
        ),
      ),
    );
  }
}
