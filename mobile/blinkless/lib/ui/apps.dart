import 'package:app_screens/app_screens.dart';
import 'package:material_ui/material_ui.dart';

import 'look.dart';

/// Lists the installed apps and returns the chosen one.
class AppsScreen extends StatefulWidget {
  const AppsScreen({super.key});
  @override
  State<AppsScreen> createState() => _AppsScreenState();
}

class _AppsScreenState extends State<AppsScreen> {
  late final _apps = installedApps();
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final ink = Tone.of(context);
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
              child: Row(
                children: [
                  RoundButton('back', 'Cancel', () => Navigator.pop(context)),
                  const SizedBox(width: 14),
                  Text('Choose an app', style: ink.title(24)),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
              child: TextField(
                onChanged: (v) => setState(() => _query = v),
                style: ink.body(),
                decoration: const InputDecoration(hintText: 'Search apps'),
              ),
            ),
            Expanded(
              child: FutureBuilder(
                future: _apps,
                builder: (context, snap) {
                  if (snap.hasError) return Center(child: Text('${snap.error}', style: ink.body(ink.red)));
                  if (!snap.hasData) return const Center(child: Owl('loading', size: 120));
                  final found = snap.data!.where((a) => a.name.toLowerCase().contains(_query.toLowerCase())).toList();
                  return ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                    itemCount: found.length,
                    itemBuilder: (context, i) => Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Tile(
                        padding: const EdgeInsets.all(12),
                        onTap: () => Navigator.pop(context, found[i]),
                        child: Row(
                          children: [
                            if (found[i].icon != null) Image.memory(found[i].icon!, width: 40, height: 40, excludeFromSemantics: true),
                            const SizedBox(width: 14),
                            Expanded(child: Text(found[i].name, style: ink.strong())),
                          ],
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Makes sure Android lets Blinkless read other apps. Explains it first, and returns whether it is on.
Future<bool> askForAccess(BuildContext context) async {
  if (await accessOn()) return true;
  if (!context.mounted) return false;
  await showDialog<void>(context: context, builder: (_) => const _Access());
  return accessOn();
}

class _Access extends StatefulWidget {
  const _Access();
  @override
  State<_Access> createState() => _AccessState();
}

class _AccessState extends State<_Access> {
  // Closes by itself once access is on and you are back.
  late final _life = AppLifecycleListener(
    onResume: () async {
      if (await accessOn() && mounted) Navigator.pop(context);
    },
  );
  @override
  void initState() {
    super.initState();
    _life;
  }

  @override
  void dispose() {
    _life.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final ink = Tone.of(context);
    return Dialog(
      backgroundColor: ink.tile,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28)),
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Owl('thinking', size: 80),
            const SizedBox(height: 14),
            Text('Let Blinkless read app screens', style: ink.title(22)),
            const SizedBox(height: 10),
            Text(
              'Android calls this Accessibility. It lets Blinkless open the apps you choose, repeat your taps and read the screen. It does this only for your app monitors, and nothing leaves this phone.',
              style: ink.body(ink.soft, 14),
            ),
            const SizedBox(height: 10),
            Text(
              '1. Open Accessibility and turn on Blinkless.\n2. If Android says “Restricted setting”, open App info, tap ⋮, then “Allow restricted settings”, and do step 1 again.',
              style: ink.body(null, 14),
            ),
            const SizedBox(height: 20),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                Pill('Open Accessibility', icon: null, look: Look.primary, onTap: () => attempt(context, openAccessSettings)),
                Pill('App info', icon: null, onTap: () => attempt(context, openAppInfo)),
                Pill('Cancel', icon: null, onTap: () => Navigator.pop(context)),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
