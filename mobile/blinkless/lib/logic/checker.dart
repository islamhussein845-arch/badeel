import 'dart:async';
import 'dart:math';

import 'core.dart';
import 'store.dart';

class ReadResult {
  ReadResult(this.text, [this.image]);
  final String text;
  final List<int>? image;
}

class ReadError implements Exception {
  ReadError(this.message, {this.blocked = false, this.retry});
  final String message;
  final Duration? retry; // not a failure: the phone was locked or in use, so try again after this long
  final bool blocked;
  @override
  String toString() => message;
}

class Alert {
  Alert({required this.title, required this.body, this.id, this.url, this.mood = 'alert', this.fromPc = false});
  final String title, body, mood;
  final String? id, url;
  final bool fromPc;
}

typedef Reader = Future<ReadResult> Function(Monitor m);
typedef Notifier = Future<void> Function(Alert a);

/// Checks the phone's own monitors. Follows the desktop app's rules.
class Checker {
  Checker(this.store, this.read, this.notify, {this.onChange});
  final Store store;
  final Reader read;
  final Notifier notify;
  final void Function()? onChange;
  final checking = <String>{};
  bool offline = false;
  bool _running = false;
  final _queue = <String>[];
  final _reports = <String, String?>{}; // null: stopped working

  static const keep = 50;

  bool due(Monitor m) => !m.paused && nowMs() >= m.nextAt;

  /// Checks everything that is due. Stops starting new checks after [limit].
  Future<void> runDue({Duration? limit}) async {
    if (store.settings['paused'] == true) return;
    await run(store.monitors.where(due).map((m) => m.id), limit: limit);
  }

  Future<void> run(Iterable<String> ids, {Duration? limit}) async {
    for (final id in ids) {
      if (checking.add(id)) _queue.add(id);
    }
    if (_queue.isNotEmpty) onChange?.call();
    if (_running) return;
    _running = true;
    final clock = Stopwatch()..start();
    try {
      while (_queue.isNotEmpty) {
        if (limit != null && clock.elapsed > limit) {
          checking.removeAll(_queue);
          _queue.clear();
          break;
        }
        final id = _queue.removeAt(0);
        try {
          await _check(id);
        } finally {
          checking.remove(id);
          onChange?.call();
        }
      }
      await _sendReports();
    } finally {
      _running = false;
    }
  }

  /// Applies a change to the stored monitor, unless it was edited or deleted while the page was loading.
  bool _write(Monitor before, void Function(Json m) change) => store.update(() {
    final m = store.find(before.id);
    if (m == null || m.time('editedAt') != before.time('editedAt')) return false;
    change(m.data);
    return true;
  });

  Future<void> _check(String id) async {
    final m = store.find(id);
    if (m == null) return;
    final ReadResult page;
    try {
      page = await read(m);
      if (page.text.isEmpty) throw ReadError(m.isApp ? 'The screen has no text Blinkless can read' : 'The page returned no text');
    } catch (e) {
      return _failed(m, e);
    }
    offline = false;
    final now = nowMs(), text = page.text, wasDown = m.down;
    final shot = page.image == null ? null : store.saveShot(id, page.image!);
    var news = 'Checked: no change.';
    Alert? alert;
    final written = _write(m, (d) {
      final old = d['text'] as String?, oldShot = d['shot'];
      healthy(d);
      d['checkedAt'] = d['goodAt'] = now;
      if (shot != null) d.addAll({'shot': shot, 'shotAt': now});
      if (old == null) {
        d['text'] = text;
        news = 'First check done. Watching from now on.';
        return;
      }
      if (old == text) return;
      final changes = diff(old, text), hit = matches(m.data['condition'], text, changes);
      d['history'] = [
        {'at': now, 'old': old, 'text': text, 'alert': hit, 'oldShot': oldShot, 'shot': shot},
        ...?(d['history'] as List?),
      ].take(keep).toList();
      d.addAll({'text': text, 'changedAt': now});
      news = 'Changed, but it did not match your alert rule.';
      if (hit) {
        d['unread'] = m.unread + 1;
        final added = changes.where((c) => c.kind == Kind.add).map((c) => c.text).take(3).join(' · ');
        alert = Alert(id: id, title: m.name, body: added.isEmpty ? 'Content was removed from the ${m.isApp ? 'screen' : 'page'}' : added, url: m.url);
      }
    });
    store.pruneShots(id);
    if (!written) return;
    if (alert != null) {
      _reports.remove(id); // the change alert already shows that it works
      await notify(alert!);
    } else if (wasDown) {
      _report(id, 'Working again. ${news.replaceFirst('Checked: no', 'No')}');
    } else if (m.everyCheck) {
      await notify(Alert(id: id, title: m.name, body: news, url: m.url, mood: news.startsWith('Changed') ? 'surprised' : 'success'));
    }
  }

  static final _noInternet = RegExp(r'ERR_INTERNET_DISCONNECTED|appears to be offline|Network is unreachable', caseSensitive: false);
  static final _hiccup = RegExp(r'ERR_NETWORK_CHANGED|ERR_NETWORK_IO_SUSPENDED|connection was lost', caseSensitive: false);

  Future<void> _failed(Monitor m, Object e) async {
    final now = nowMs(), message = e is TimeoutException ? 'Timed out' : '$e', waits = (m.data['waits'] ?? 0) as int;
    final lost = _noInternet.hasMatch(message);
    offline = lost;
    if (lost || _hiccup.hasMatch(message) && waits < 4) {
      // our connection, not the page
      _write(m, (d) => d.addAll({'waits': waits + 1, 'retryAt': now + 15000}));
      return;
    }
    if (e is ReadError && e.retry != null) {
      _write(m, (d) => d.addAll({'waiting': message, 'retryAt': now + e.retry!.inMilliseconds}));
      return;
    }
    final blocked = e is ReadError && e.blocked;
    final next = afterFail(fails: m.fails, down: m.down, interval: m.interval, blocked: blocked);
    final wait = m.isApp ? max(next.wait, min(m.interval, 900)) : next.wait; // don't keep taking over the screen
    final written = _write(
      m,
      (d) => d.addAll({
        'waiting': null, 'error': message, 'blocked': blocked, 'checkedAt': now, 'fails': next.fails, 'retryAt': now + wait * 1000, 'down': m.down || next.warn, //
      }),
    );
    if (!written) return;
    if (next.warn) {
      _report(m.id, null);
    } else if (m.everyCheck) {
      await notify(Alert(id: m.id, title: m.name, body: 'Check failed: $message', url: m.url, mood: 'error'));
    }
  }

  static void healthy(Json d) => d.addAll({'error': null, 'blocked': false, 'down': false, 'fails': 0, 'waits': 0, 'waiting': null, 'retryAt': null});

  void _report(String id, String? good) {
    if (good != null && _reports.containsKey(id) && _reports[id] == null) {
      _reports.remove(id); // failed and recovered before anyone was told
    } else {
      _reports[id] = good;
    }
  }

  /// "Stopped working" and "working again" messages. Ones from the same round share an alert.
  Future<void> _sendReports() async {
    final all = [for (final e in _reports.entries) (m: store.find(e.key), good: e.value)].where((r) => r.m != null).toList();
    _reports.clear();
    for (final list in [all.where((r) => r.good == null).toList(), all.where((r) => r.good != null).toList()]) {
      if (list.isEmpty) continue;
      final m = list.first.m!, good = list.first.good;
      if (list.length > 1) {
        await notify(
          Alert(title: '${list.length} monitors ${good != null ? 'are working again' : 'stopped working'}', body: list.map((r) => r.m!.name).join(', '), mood: good != null ? 'success' : 'error'),
        );
      } else if (good != null) {
        await notify(Alert(id: m.id, title: m.name, body: good, url: m.url, mood: 'success'));
      } else {
        final last = m.time('goodAt');
        await notify(
          Alert(
            id: m.id,
            title: m.name,
            url: m.url,
            mood: m.blocked ? 'angry' : 'error', //
            body: '${m.blocked ? 'This site is blocking the checks.' : "Couldn't check this ${m.isApp ? 'app' : 'page'}."}${last > 0 ? ' Last good check: ${when(last)}.' : ''}',
          ),
        );
      }
    }
  }
}
