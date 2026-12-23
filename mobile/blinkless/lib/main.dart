import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'logic/app.dart';
import 'logic/background.dart';
import 'logic/notify.dart';
import 'logic/reader.dart';
import 'ui/detail.dart';
import 'ui/home.dart';
import 'ui/look.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final store = await openStore();
  await Future.wait([loadFonts(), Owl.load()]);
  final app = Blinkless(store, readPage, notifier(store));
  runApp(BlinklessApp(app));
  await setupNotifications(onOpen: (p) => openAlert(app, p));
  final from = await openedFrom();
  if (from != null) openAlert(app, from);
  await askToNotify();
  await setupBackground();
  if (store.settings['live'] == true) await setLive(true);
}

final _navigator = GlobalKey<NavigatorState>();

void openAlert(Blinkless app, String payload) {
  final a = payload.isEmpty ? {} : jsonDecode(payload) as Map, id = a['id'] as String?;
  if (a['pc'] == true && app.pc != null) {
    app.show(pc: true);
  } else {
    app.show(pc: false);
  }
  _navigator.currentState?.popUntil((r) => r.isFirst);
  if (id != null) _navigator.currentState?.push(MaterialPageRoute(builder: (_) => DetailScreen(app, app.source, id)));
}

class BlinklessApp extends StatefulWidget {
  const BlinklessApp(this.app, {super.key});
  final Blinkless app;
  @override
  State<BlinklessApp> createState() => _BlinklessAppState();
}

class _BlinklessAppState extends State<BlinklessApp> {
  late final AppLifecycleListener _life;
  @override
  void initState() {
    super.initState();
    _life = AppLifecycleListener(onResume: widget.app.resume, onHide: widget.app.leave);
    widget.app.resume();
  }

  @override
  void dispose() {
    _life.dispose();
    widget.app.leave();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.app,
    builder: (context, _) {
      final mode = switch (widget.app.store.settings['theme']) {
        'light' => ThemeMode.light,
        'system' => ThemeMode.system,
        _ => ThemeMode.dark,
      };
      return MaterialApp(
        title: 'Blinkless',
        navigatorKey: _navigator,
        debugShowCheckedModeBanner: false,
        theme: theme(Brightness.light),
        darkTheme: theme(Brightness.dark),
        themeMode: mode,
        builder: (context, child) => AnnotatedRegion<SystemUiOverlayStyle>(value: Tone.of(context).dark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark, child: child!),
        home: HomeScreen(widget.app),
      );
    },
  );
}
