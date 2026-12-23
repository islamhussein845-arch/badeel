// Runs against a real desktop app: PC_CODE='blinkless://…' SHOTS=folder flutter test test/pc_test.dart
import 'dart:io';
import 'dart:ui' as ui;

import 'package:blinkless/logic/app.dart';
import 'package:blinkless/logic/checker.dart';
import 'package:blinkless/logic/link.dart';
import 'package:blinkless/logic/store.dart';
import 'package:blinkless/main.dart';
import 'package:blinkless/ui/look.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

final code = Platform.environment['PC_CODE'], page = Platform.environment['PAGE'], shots = Platform.environment['SHOTS'];

void main() {
  testWidgets('the phone app with a real PC', skip: code == null, (t) async {
    HttpOverrides.global = null;
    t.view
      ..physicalSize = const Size(824, 1784)
      ..devicePixelRatio = 2;
    final dir = Directory.systemTemp.createTempSync('blinkless'), store = Store(dir), sent = <Alert>[];
    final app = Blinkless(store, (_) async => ReadResult('Thu 24 Dec\nMAX 3:00pm'), (a) async => sent.add(a));
    await t.runAsync(() => Future.wait([loadFonts(), Owl.load()]));
    final root = GlobalKey();
    await t.pumpWidget(RepaintBoundary(key: root, child: BlinklessApp(app)));
    Future<void> settle([int ms = 1500]) async {
      for (var i = 0; i < ms ~/ 100; i++) {
        await t.runAsync(() => Future.delayed(const Duration(milliseconds: 100)));
        await t.pump(const Duration(milliseconds: 100));
      }
    }

    Future<void> snap(String name) async {
      await t.runAsync(() async {
        for (final e in find.byType(Image).evaluate()) {
          await precacheImage((e.widget as Image).image, e);
        }
      });
      await t.pump(const Duration(milliseconds: 100));
      await t.runAsync(() async {
        final img = await (root.currentContext!.findRenderObject() as RenderRepaintBoundary).toImage(pixelRatio: 1.5);
        File('$shots/$name.png').writeAsBytesSync((await img.toByteData(format: ui.ImageByteFormat.png))!.buffer.asUint8List());
      });
    }

    await settle(300);
    await snap('1empty');
    await t.tap(find.text('Add your first page'));
    await settle(600);
    await t.enterText(find.byType(TextField).first, 'https://example.com/film');
    await snap('2editor');
    await t.tap(find.text('Save monitor'));
    await settle(600);
    expect(find.text('example.com'), findsOneWidget);
    await t.runAsync(() => app.pair(code!));
    await settle(600);
    expect(find.text('VOX showtimes'), findsOneWidget);
    await snap('3pc');

    final wrong = PcLink.fromCode(code!.replaceFirst(RegExp(r'k=.{4}'), 'k=AAAA'));
    await t.runAsync(() async => expect(() => wrong.call('list'), throwsA(isA<LinkError>())));

    await t.runAsync(() async => (await HttpClient().getUrl(Uri.parse('$page/change'))).close());
    final id = app.pc!.monitors.first.id;
    await t.runAsync(() => app.pc!.check(id));
    for (var i = 0; i < 12 && !sent.any((a) => a.fromPc); i++) {
      await settle(1000);
    }
    expect(sent.where((a) => a.fromPc).single.body, 'MAX 9:00pm');
    expect(app.pc!.find(id)!.unread, 1);
    await t.tap(find.text('VOX showtimes'));
    await settle(2500);
    await snap('4detail');
    await t.drag(find.byType(ListView).last, const Offset(0, -760));
    await settle(1200);
    expect(find.text('MAX 9:00pm'), findsWidgets);
    expect(find.byType(Image), findsWidgets); // the PC's screenshots arrived
    await snap('5history');
    await t.runAsync(() async {
      final made = await app.pc!.save({'url': '$page/', 'name': 'Made on the phone', 'delay': 0}, null);
      expect(app.pc!.find(made)!.name, 'Made on the phone');
      await app.pc!.pause(made);
      expect(app.pc!.find(made)!.paused, true);
      await app.pc!.remove(made);
      expect(app.pc!.find(made), null);
    });
    await t.tap(find.byTooltip('Back'));
    await settle(600);
    await t.tap(find.byTooltip('Settings'));
    await settle(600);
    await snap('6settings');
    await t.tap(find.text('Light'));
    await settle(400);
    await t.tap(find.byTooltip('Back'));
    await settle(600);
    await snap('7light');
    app.unpair();
    await t.pumpWidget(const SizedBox());
    dir.deleteSync(recursive: true);
  });
}
