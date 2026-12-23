import 'package:flutter/services.dart';

class InstalledApp {
  InstalledApp(this.package, this.name, this.icon);
  final String package, name;
  final Uint8List? icon;
}

/// Why a screen could not be read. [retry]: nothing is wrong, the phone was locked or busy, so try again after this long.
class ScreenError implements Exception {
  ScreenError(this.message, {this.retry});
  final String message;
  final Duration? retry;
  @override
  String toString() => message;
}

const _channel = MethodChannel('blinkless/app_screens');

Future<T?> _call<T>(String name, [Object? args]) async {
  try {
    return await _channel.invokeMethod<T>(name, args);
  } on PlatformException catch (e) {
    throw ScreenError(
      e.message ?? 'Unknown problem',
      retry: switch (e.code) {
        'later' => const Duration(minutes: 1),
        'skipped' => const Duration(minutes: 10),
        _ => null,
      },
    );
  }
}

/// Whether the owner has turned Blinkless on in Android's Accessibility settings.
Future<bool> accessOn() async => await _call<bool>('accessOn') ?? false;
Future<void> openAccessSettings() => _call('openAccessSettings');

/// This app's own page in Android settings, where "Allow restricted settings" is.
Future<void> openAppInfo() => _call('openAppInfo');
Future<void> openApp(String package) => _call('open', {'package': package});

/// Gives hidden web pages their size when no window of ours is open.
Future<void> sizeHiddenPages() => _call('sizeHiddenPages');

Future<List<InstalledApp>> installedApps() async => [for (final a in await _call<List>('apps') ?? []) InstalledApp(a['package'], a['name'], a['icon'])];

/// Opens the app and follows the owner to a screen. Returns the taps and swipes, or null if cancelled.
Future<List<Map<String, dynamic>>?> recordSteps(String package) async => (await _call<List>('record', {'package': package}))?.map((s) => (s as Map).cast<String, dynamic>()).toList();

/// Opens the app, repeats the steps, reads the screen and goes back to where the phone was.
Future<({List<String> lines, Uint8List? image})> readScreen(String package, String name, List steps, {required int delay}) async {
  final r = (await _call<Map>('read', {'package': package, 'name': name, 'steps': steps, 'delay': delay}))!;
  return (lines: (r['lines'] as List).cast<String>(), image: r['image'] as Uint8List?);
}
