import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';

import 'background.dart';
import 'checker.dart';
import 'core.dart';
import 'link.dart';
import 'store.dart';

/// Where monitors live: on this phone, or on the paired PC. The screens treat both the same.
abstract class Source extends ChangeNotifier {
  List<Monitor> get monitors;
  Set<String> get checking;
  bool get paused;
  bool get offline;
  String? get problem => null;
  int get clockOffset => 0; // the PC's clock minus ours
  Future<Monitor?> full(String id);
  Future<String> save(Json fields, String? id);
  Future<void> remove(String id);
  Future<void> pause(String id);
  Future<void> check(String id);
  Future<void> checkAll();
  Future<void> seen(String id);
  Future<void> clearHistory(String id);
  Future<Uint8List?> shot(String id, String name);

  Monitor? find(String id) => monitors.where((m) => m.id == id).firstOrNull;
}

class PhoneSource extends Source {
  PhoneSource(this.store, Reader read, Notifier notify) {
    checker = Checker(store, read, notify, onChange: notifyListeners);
  }
  final Store store;
  late final Checker checker;

  @override
  List<Monitor> get monitors => store.monitors;
  @override
  Set<String> get checking => checker.checking;
  @override
  bool get paused => store.settings['paused'] == true;
  @override
  bool get offline => checker.offline;
  @override
  Future<Monitor?> full(String id) async => store.find(id);

  void refresh() {
    store.load();
    notifyListeners();
  }

  void _change(String id, void Function(Json m) f) {
    store.update(() {
      final m = store.find(id);
      if (m != null) f(m.data);
    });
    notifyListeners();
  }

  @override
  Future<String> save(Json fields, String? id) async {
    final clean = cleanFields(fields), key = id ?? Store.newId();
    store.update(() {
      final m = id == null ? null : store.find(id);
      if (m == null) {
        (store.db['monitors'] as List).add(<String, dynamic>{'id': key, 'history': [], ...clean, 'checkedAt': 0});
        return;
      }
      String source(Json x) => jsonEncode([x['url'], x['mode'], x['include'], x['exclude'], x['steps']]);
      if (source(m.data) != source(clean)) m.data.addAll({'text': null, 'goodAt': null});
      m.data.addAll({...clean, 'checkedAt': 0, 'editedAt': nowMs()});
      Checker.healthy(m.data);
    });
    notifyListeners();
    unawaited(check(key));
    return key;
  }

  @override
  Future<void> remove(String id) async {
    store.update(() => (store.db['monitors'] as List).removeWhere((m) => m['id'] == id));
    store.pruneShots(id);
    notifyListeners();
  }

  @override
  Future<void> pause(String id) async => _change(id, (m) => m['paused'] = m['paused'] != true);
  @override
  Future<void> check(String id) => checker.run([id]);
  @override
  Future<void> checkAll() => checker.run(monitors.where((m) => !m.paused).map((m) => m.id));
  @override
  Future<void> seen(String id) async => (find(id)?.unread ?? 0) > 0 ? _change(id, (m) => m['unread'] = 0) : null;
  @override
  Future<void> clearHistory(String id) async {
    _change(id, (m) => m.addAll({'history': [], 'unread': 0}));
    store.pruneShots(id);
  }

  @override
  Future<Uint8List?> shot(String id, String name) async => store.shot(id, name)?.readAsBytesSync();
}

class PcSource extends Source {
  PcSource(this.link);
  final PcLink link;
  Json _list = {};
  String? _problem;
  bool _polling = false;
  final _full = <String, (String, Monitor)>{};

  bool get loaded => _list.isNotEmpty;
  @override
  String? get problem => _problem;
  @override
  int get clockOffset => _list['offset'] ?? 0;
  @override
  late List<Monitor> monitors = const [];
  @override
  Set<String> get checking => {...?(_list['checking'] as List?)?.cast<String>()};
  @override
  bool get paused => _list['paused'] == true;
  @override
  bool get offline => _list['offline'] == true;

  Future<void> poll() async {
    if (_polling) return;
    _polling = true;
    final before = _problem;
    try {
      final r = await link.call('list', {'rev': _list['rev']}) as Json;
      _problem = null;
      if (r['same'] != true) {
        _list = {...r, 'offset': (r['now'] as int) - nowMs()};
        monitors = (r['monitors'] as List).map((m) => Monitor(m)).toList();
        notifyListeners();
      }
    } on LinkError catch (e) {
      _problem = e.message;
    } finally {
      _polling = false;
      if (before != _problem) notifyListeners();
    }
  }

  Future<dynamic> _do(String name, [Object? arg]) async {
    final r = await link.call(name, arg);
    await poll();
    return r;
  }

  @override
  Future<Monitor?> full(String id) async {
    final rev = '${_list['rev']}', cached = _full[id];
    if (cached != null && cached.$1 == rev) return cached.$2;
    final m = await link.call('monitor', id);
    if (m == null) return null;
    _full.clear();
    return (_full[id] = (rev, Monitor(m))).$2;
  }

  @override
  Future<String> save(Json fields, String? id) async => await _do('save', {...cleanFields(fields), 'id': id});
  @override
  Future<void> remove(String id) => _do('remove', id);
  @override
  Future<void> pause(String id) => _do('pause', id);
  @override
  Future<void> check(String id) => _do('check', id);
  @override
  Future<void> checkAll() => _do('checkAll');
  @override
  Future<void> seen(String id) async => (find(id)?.unread ?? 0) > 0 ? await _do('seen', id) : null;
  @override
  Future<void> clearHistory(String id) => _do('clearHistory', id);
  @override
  Future<Uint8List?> shot(String id, String name) async {
    final data = await link.call('shot', {'id': id, 'name': name}) as String?;
    return data == null ? null : base64Decode(data.substring(data.indexOf(',') + 1));
  }
}

/// The whole app's state.
class Blinkless extends ChangeNotifier {
  Blinkless(this.store, Reader read, this.notify) {
    phone = PhoneSource(store, read, notify)..addListener(notifyListeners);
    _connect();
  }
  final Store store;
  final Notifier notify;
  late final PhoneSource phone;
  PcSource? pc;
  bool showPc = false;
  Timer? _timer;
  int _ticks = 0;
  bool _relaying = false;

  Source get source => showPc && pc != null ? pc! : phone;

  void _connect() {
    pc?.removeListener(notifyListeners);
    final link = PcLink.fromStore(store);
    pc = link == null ? null : (PcSource(link)..addListener(notifyListeners));
    if (pc == null) showPc = false;
  }

  /// Pairs with the PC in this code. Throws a [LinkError] if it can't be reached.
  Future<void> pair(String code) async {
    final link = PcLink.fromCode(code);
    final r = await link.call('alerts') as Json; // only alerts from now on
    store.set({
      'pc': {...link.toJson(), 'after': r['last']},
    });
    _connect();
    showPc = true;
    notifyListeners();
    await pc!.poll();
  }

  void unpair() {
    store.set({'pc': null});
    _connect();
    notifyListeners();
  }

  void show({required bool pc}) {
    showPc = pc;
    notifyListeners();
    if (pc) unawaited(this.pc?.poll());
  }

  void set(Json values) {
    store.set(values);
    notifyListeners();
  }

  /// While the app is on screen: due checks and news from the PC.
  void resume() {
    store.markOpen(true);
    phone.refresh();
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 3), (_) => _tick());
    _tick();
  }

  void leave() {
    _timer?.cancel();
    _timer = null;
    store.markOpen(false);
  }

  void _tick() {
    store.markOpen(true);
    unawaited(phone.checker.runDue());
    final p = pc;
    if (p == null) return;
    if (showPc) unawaited(p.poll());
    if (_ticks++ % 3 == 0 && !_relaying) {
      _relaying = true;
      relayPcAlerts(store, notify, p.link).catchError((_) {}, test: (e) => e is LinkError || e is IOException).whenComplete(() => _relaying = false);
    }
  }
}
