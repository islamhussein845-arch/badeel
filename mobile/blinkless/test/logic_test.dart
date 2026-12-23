import 'dart:io';

import 'package:blinkless/logic/app.dart';
import 'package:blinkless/logic/checker.dart';
import 'package:blinkless/logic/core.dart';
import 'package:blinkless/logic/link.dart';
import 'package:blinkless/logic/store.dart';
import 'package:flutter_test/flutter_test.dart' hide matches;

void main() {
  test('diff and conditions match the desktop app', () {
    expect(clean(' a \n\n  b   c '), 'a\nb c');
    expect(diff('a\nb\nc', 'a\nc\nd').where((c) => c.kind != Kind.same).map((c) => '${c.kind.name} ${c.text}'), ['del b', 'add d']);
    final d = diff('Price 1,200', 'Price 900\nIMAX 9pm');
    bool hit(String type, String value) => matches({'type': type, 'value': value}, 'Price 900\nIMAX 9pm', d);
    expect(
      [hit('any', ''), hit('added', 'imax'), hit('below', '1000'), hit('above', '1000'), hit('contains', '4DX'), hit('not_contains', '4DX'), hit('regex', r'^imax \d')],
      [true, true, true, false, false, true, true],
    );
  });

  test('block pages and retries match the desktop app', () {
    expect(isBlocked(status: 403), true);
    expect(isBlocked(title: 'Just a moment...', text: 'Verifying you are human.'), true);
    expect(isBlocked(title: 'VOX Cinemas', text: 'Thu 24 Dec\nMAX 3:00pm'), false);
    expect(isBlocked(title: 'Film news', text: 'security check at the door. ' * 100), false);
    var fails = 0;
    var down = false;
    final waits = [
      for (var i = 0; i < 5; i++)
        () {
          final r = afterFail(fails: fails, down: down, interval: 30, blocked: true);
          fails = r.fails;
          down |= r.warn;
          return r.wait;
        }(),
    ];
    expect(waits, [600, 1200, 2400, 3600, 3600]);
  });

  group('on the phone', () {
    late Directory dir;
    late Store store;
    late List<Alert> sent;
    late Object Function() page;
    late PhoneSource phone;
    setUp(() {
      dir = Directory.systemTemp.createTempSync('blinkless');
      store = Store(dir);
      sent = [];
      phone = PhoneSource(store, (_) async {
        final p = page();
        return p is String ? ReadResult(p, [1, 2, 3]) : throw p;
      }, (a) async => sent.add(a));
    });
    tearDown(() => dir.deleteSync(recursive: true));
    Future<Monitor> check(String id) async {
      await Future.delayed(const Duration(milliseconds: 5)); // screenshots are named by time
      await phone.check(id);
      return phone.find(id)!;
    }

    Future<String> add([Json more = const {}]) async {
      final id = await phone.save({'url': 'https://a.example/x', ...more}, null);
      await Future.delayed(const Duration(milliseconds: 30));
      return id;
    }

    test('a change alerts, keeps history and tidies screenshots', () async {
      page = () => 'MAX 3pm';
      final id = await add();
      expect(sent, isEmpty);
      await check(id);
      page = () => 'MAX 9pm';
      final m = await check(id);
      expect(sent.single.body, 'MAX 9pm');
      expect([m.unread, m.history.length, m.name], [1, 1, 'a.example']);
      expect(store.shot(id, m.history[0]['oldShot']), isNotNull);
      expect(Directory('${dir.path}/shots/$id').listSync().length, 2);
      expect(Store(dir).find(id)!.text, 'MAX 9pm'); // it was saved
      await phone.remove(id);
      expect(Directory('${dir.path}/shots/$id').listSync(), isEmpty);
    });

    test('one warning after three failures, then one when it works again', () async {
      page = () => 'ok';
      final id = await add();
      page = () => ReadError('HTTP 500');
      await check(id);
      expect((await check(id)).down, false);
      expect(sent, isEmpty);
      expect((await check(id)).down, true);
      await check(id);
      expect(sent.single.body, startsWith("Couldn't check this page. Last good check: "));
      page = () => 'ok';
      expect((await check(id)).error, null);
      expect(sent.last.body, 'Working again. No change.');
      expect(sent.length, 2);
    });

    test('no internet is not a failure', () async {
      page = () => 'ok';
      final id = await add();
      page = () => ReadError('net::ERR_INTERNET_DISCONNECTED');
      for (var i = 0; i < 6; i++) {
        await check(id);
      }
      expect([phone.offline, phone.find(id)!.error, sent.length], [true, null, 0]);
    });

    test('a block page is never a change', () async {
      page = () => 'ok';
      final id = await add();
      page = () => ReadError('The site blocked the check', blocked: true);
      await check(id);
      final m = await check(id);
      expect([m.blocked, m.text, m.history.length, sent.single.mood], [true, 'ok', 0, 'angry']);
    });

    test('every check notifies when asked, and pausing stops due checks', () async {
      page = () => 'ok';
      final id = await add({'everyCheck': true});
      await check(id);
      expect(sent.map((a) => a.body), ['First check done. Watching from now on.', 'Checked: no change.']);
      store.update(() => store.find(id)!.data['checkedAt'] = 0);
      expect(phone.checker.due(store.find(id)!), true);
      await phone.pause(id);
      expect(phone.checker.due(store.find(id)!), false);
    });

    test('an app screen waits while the phone is locked, then works', () async {
      Json app(Json more) => {
        'mode': 'app',
        'app': {'package': 'com.vox', 'name': 'VOX'},
        'steps': [],
        'interval': 60,
        'everyCheck': true,
        ...more,
      };
      page = () => ReadError('Waiting for you to unlock the phone', retry: const Duration(minutes: 1));
      final id = await phone.save(app({}), null);
      await Future.delayed(const Duration(milliseconds: 30));
      for (var i = 0; i < 4; i++) {
        await check(id);
      }
      var m = phone.find(id)!;
      expect([m.name, m.interval, m.waiting, m.error, m.fails, sent.length], ['VOX', 300, 'Waiting for you to unlock the phone', null, 0, 0]);
      expect(m.nextAt - nowMs(), inInclusiveRange(50000, 60000));
      page = () => 'MAX 9pm';
      m = await check(id);
      expect([m.waiting, m.text], [null, 'MAX 9pm']);
      page = () => ReadError("Couldn't find “Showtimes”");
      m = await check(id);
      expect([m.fails, m.nextAt - nowMs() > 290000], [1, true]);
      expect(() => phone.save(app({'app': null}), null), throwsFormatException);
    });

    test('a bad address is refused', () => expect(phone.save({'url': 'ftp://x'}, null), throwsFormatException));
  });

  test('a first start and a damaged file both work', () {
    final dir = Directory.systemTemp.createTempSync('blinkless');
    expect([Store(dir).pc, Store(dir).monitors.length], [null, 0]);
    File('${dir.path}/blinkless.json').writeAsStringSync('{broken');
    expect(Store(dir).settings['theme'], 'dark');
    expect(File('${dir.path}/blinkless.json.broken').existsSync(), true);
    dir.deleteSync(recursive: true);
  });

  test('app lines are filtered by the words you gave', () {
    const lines = ['VOX', 'MAX 9pm\nMAX 11pm', '4DX 3pm', 'Offer ends 04:59'];
    expect(pickLines(lines, [], ['offer']), 'VOX\nMAX 9pm\nMAX 11pm\n4DX 3pm');
    expect(pickLines(lines, ['max'], ['11pm']), 'MAX 9pm');
    expect(pickLines(lines, ['imax'], []), 'None of your lines are on the screen');
    expect(pickLines([], [], []), '');
  });

  test('only real pairing codes are accepted', () {
    expect(() => PcLink.fromCode('https://example.com'), throwsA(isA<LinkError>()));
    expect(PcLink.fromCode('blinkless://pair?h=192.168.1.5,pc.local&p=47800&k=${'A' * 43}&n=My+PC').name, 'My PC');
  });
}
