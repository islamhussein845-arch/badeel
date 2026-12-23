import 'dart:convert';
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

import 'checker.dart';
import 'store.dart';

final _plugin = FlutterLocalNotificationsPlugin();
bool _ready = false;
bool _ownSound = false;

Future<void> setupNotifications({void Function(String payload)? onOpen}) async {
  if (_ready && onOpen == null) return;
  await _plugin.initialize(
    settings: const InitializationSettings(
      android: AndroidInitializationSettings('ic_stat'),
      iOS: DarwinInitializationSettings(requestAlertPermission: false, requestSoundPermission: false, requestBadgePermission: false),
    ),
    onDidReceiveNotificationResponse: (r) => onOpen?.call(r.payload ?? ''),
  );
  try {
    await rootBundle.load('assets/personal/sound.mp3'); // tool/personal.py also puts it where Android looks for alert sounds
    _ownSound = true;
  } catch (_) {
    _ownSound = false;
  }
  _ready = true;
}

/// The alert that opened the app, if one did.
Future<String?> openedFrom() async {
  final d = await _plugin.getNotificationAppLaunchDetails();
  return d?.didNotificationLaunchApp == true ? d?.notificationResponse?.payload : null;
}

Future<bool> askToNotify() async => Platform.isAndroid
    ? await _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()?.requestNotificationsPermission() ?? true
    : await _plugin.resolvePlatformSpecificImplementation<IOSFlutterLocalNotificationsPlugin>()?.requestPermissions(alert: true, sound: true) ?? true;

Notifier notifier(Store store) => (a) async {
  await setupNotifications();
  final sound = store.settings['sound'] != false;
  final owl = await rootBundle.load('assets/brand/owl-${a.mood}.png').catchError((_) => rootBundle.load('assets/brand/owl-alert.png'));
  await _plugin.show(
    id: DateTime.now().microsecondsSinceEpoch ~/ 1000 % 0x7fffffff,
    title: a.fromPc ? '${a.title} (PC)' : a.title,
    body: a.body,
    payload: jsonEncode({'id': a.id, 'url': a.url, 'pc': a.fromPc}),
    notificationDetails: NotificationDetails(
      android: AndroidNotificationDetails(
        sound ? 'alerts' : 'alerts_silent', // Android fixes a channel's sound when it is made, so there is one of each
        sound ? 'Alerts' : 'Silent alerts',
        importance: Importance.high,
        priority: Priority.high,
        playSound: sound,
        sound: _ownSound ? const RawResourceAndroidNotificationSound('blinkless') : null,
        largeIcon: ByteArrayAndroidBitmap(owl.buffer.asUint8List(owl.offsetInBytes, owl.lengthInBytes)),
        styleInformation: BigTextStyleInformation(a.body),
      ),
      iOS: DarwinNotificationDetails(presentSound: sound),
    ),
  );
};
