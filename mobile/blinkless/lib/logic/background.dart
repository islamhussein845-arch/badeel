import 'dart:async';
import 'dart:io';
import 'dart:ui';

import 'package:flutter/widgets.dart';
import 'package:flutter_foreground_task/flutter_foreground_task.dart';
import 'package:path_provider/path_provider.dart';
import 'package:workmanager/workmanager.dart';

import 'checker.dart';
import 'link.dart';
import 'notify.dart';
import 'reader.dart';
import 'store.dart';

const _task = 'com.blinkless.blinkless.check'; // also listed in the iPhone app's Info.plist

Future<Store> openStore() async => Store(await getApplicationSupportDirectory());

Checker? _checker;

/// One round of work while the app is closed: the phone's own pages, then anything the PC has raised.
Future<void> backgroundRound({Duration? limit}) async {
  final store = await openStore();
  if (store.isOpen) return;
  final checker = _checker ??= Checker(store, readPage, notifier(store));
  checker.store.load();
  await checker.runDue(limit: limit);
  await relayPcAlerts(checker.store, checker.notify);
}

Future<void> relayPcAlerts(Store store, Notifier notify, [PcLink? link]) async {
  final pc = link ?? PcLink.fromStore(store);
  if (pc == null) return;
  try {
    for (final a in await newPcAlerts(store, pc)) {
      await notify(Alert(title: a['title'] ?? 'Blinkless', body: a['body'] ?? '', id: a['id'], url: a['url'], mood: a['mood'] ?? 'alert', fromPc: true));
    }
  } on LinkError {
    if (link != null) rethrow; // in the background: away from home or the PC is off, so try again next time
  }
}

@pragma('vm:entry-point')
void workerMain() {
  Workmanager().executeTask((_, _) async {
    DartPluginRegistrant.ensureInitialized();
    if (Platform.isAndroid && await FlutterForegroundTask.isRunningService) return true; // "Stay on" is already doing it
    await backgroundRound(limit: Platform.isIOS ? const Duration(seconds: 15) : const Duration(minutes: 8));
    return true;
  });
}

@pragma('vm:entry-point')
void liveMain() => FlutterForegroundTask.setTaskHandler(_Live());

class _Live extends TaskHandler {
  bool _busy = false;
  @override
  Future<void> onStart(DateTime timestamp, TaskStarter starter) async => WidgetsFlutterBinding.ensureInitialized();
  @override
  void onRepeatEvent(DateTime timestamp) async {
    if (_busy) return;
    _busy = true;
    try {
      await backgroundRound();
    } catch (e) {
      debugPrint('Background round failed: $e');
    } finally {
      _busy = false;
    }
  }

  @override
  Future<void> onDestroy(DateTime timestamp, bool isTimeout) async {}
}

/// Every 15 minutes at best: the shortest gap phones allow a closed app.
Future<void> setupBackground() async {
  await Workmanager().initialize(workerMain);
  await Workmanager().registerPeriodicTask(
    _task,
    _task,
    frequency: const Duration(minutes: 15),
    constraints: Constraints(networkType: NetworkType.connected),
    existingWorkPolicy: ExistingPeriodicWorkPolicy.keep,
  );
}

/// "Stay on": an Android service with a small permanent notification that keeps checking on time. Returns why it could not start.
Future<String?> setLive(bool on) async {
  if (!Platform.isAndroid) return null;
  if (!on) {
    if (await FlutterForegroundTask.isRunningService) await FlutterForegroundTask.stopService();
    return null;
  }
  FlutterForegroundTask.init(
    androidNotificationOptions: AndroidNotificationOptions(channelId: 'live', channelName: 'Staying on', channelImportance: NotificationChannelImportance.LOW, priority: NotificationPriority.LOW),
    iosNotificationOptions: const IOSNotificationOptions(showNotification: false),
    foregroundTaskOptions: ForegroundTaskOptions(eventAction: ForegroundTaskEventAction.repeat(20000), autoRunOnBoot: true, allowWakeLock: true, allowWifiLock: true),
  );
  if (await FlutterForegroundTask.isRunningService) return null;
  if (!await FlutterForegroundTask.isIgnoringBatteryOptimizations) await FlutterForegroundTask.requestIgnoreBatteryOptimization();
  final r = await FlutterForegroundTask.startService(
    serviceTypes: [ForegroundServiceTypes.specialUse],
    notificationIcon: const NotificationIcon(metaDataName: 'com.blinkless.live_icon'),
    notificationTitle: 'Blinkless is watching',
    notificationText: 'Checking your pages in the background',
    callback: liveMain,
  );
  return r is ServiceRequestFailure ? 'Android did not let Blinkless stay on: ${r.error}' : null;
}
