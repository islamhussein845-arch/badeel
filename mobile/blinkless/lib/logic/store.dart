import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'core.dart';

/// Everything the phone keeps: one JSON file and a folder of screenshots.
/// The screen and the background task run separately, so every change re-reads the file first.
class Store {
  Store(this.dir) {
    load();
  }
  final Directory dir;
  Json db = {};

  File get _file => File('${dir.path}/blinkless.json');
  Json get settings => db['settings'];
  List<Monitor> get monitors => (db['monitors'] as List).map((m) => Monitor(m)).toList();
  Monitor? find(String id) => monitors.where((m) => m.id == id).firstOrNull;
  Json? get pc => settings['pc'];

  void load() {
    Json read = {};
    try {
      read = jsonDecode(_file.readAsStringSync());
    } on FileSystemException {
      // first start
    } on FormatException {
      _file.copySync('${_file.path}.broken');
    }
    db = {
      ...read,
      'settings': <String, dynamic>{'theme': 'dark', 'sound': true, 'paused': false, 'live': false, ...?read['settings']},
      'monitors': <dynamic>[...?read['monitors']],
    };
  }

  T update<T>(T Function() change) {
    load();
    final result = change();
    final tmp = File('${_file.path}.tmp')..writeAsStringSync(jsonEncode(db), flush: true);
    tmp.renameSync(_file.path);
    return result;
  }

  void set(Json values) => update(() => settings.addAll(values));

  // While the app is open it does the checking; this file tells the background task to stay out of the way.
  File get _open => File('${dir.path}/open');
  void markOpen(bool open) {
    if (open) {
      _open.writeAsStringSync('${nowMs()}');
    } else if (_open.existsSync()) {
      _open.deleteSync();
    }
  }

  bool get isOpen {
    try {
      return nowMs() - int.parse(_open.readAsStringSync()) < 15000;
    } catch (_) {
      return false;
    }
  }

  Directory _shots(String id) => Directory('${dir.path}/shots/$id');
  String saveShot(String id, List<int> bytes) {
    final name = '${nowMs()}.jpg';
    (File('${_shots(id).path}/$name')..parent.createSync(recursive: true)).writeAsBytesSync(bytes);
    return name;
  }

  File? shot(String id, String name) {
    final f = File('${_shots(id).path}/$name');
    return RegExp(r'^\d+\.jpg$').hasMatch(name) && f.existsSync() ? f : null;
  }

  /// Deletes this monitor's screenshots that neither the current text nor the history uses.
  void pruneShots(String id) {
    final m = find(id), dir = _shots(id);
    if (!dir.existsSync()) return;
    final used = {
      m?.shot,
      ...?m?.history.expand((h) => [h['shot'], h['oldShot']]),
    };
    for (final f in dir.listSync().whereType<File>()) {
      if (!used.contains(f.uri.pathSegments.last)) f.deleteSync();
    }
  }

  static String newId() {
    final r = Random.secure();
    return List.generate(16, (_) => r.nextInt(256).toRadixString(16).padLeft(2, '0')).join();
  }
}
