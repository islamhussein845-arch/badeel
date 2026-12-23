// The same rules as the desktop app's core.js: cleaning, diffing, alert conditions, block pages and retries.
import 'dart:math';

typedef Json = Map<String, dynamic>;

List<String> lines(String? t) => (t ?? '').split('\n').map((s) => s.replaceAll(RegExp(r'\s+'), ' ').trim()).where((s) => s.isNotEmpty).toList();
String clean(String? t) => lines(t).join('\n');

enum Kind { same, add, del }

typedef Change = ({Kind kind, String text});

/// Line diff (longest common subsequence).
List<Change> diff(String? a, String? b) {
  final x = lines(a), y = lines(b);
  var p = 0;
  while (p < x.length && p < y.length && x[p] == y[p]) {
    p++;
  }
  var q = 0;
  while (q < x.length - p && q < y.length - p && x[x.length - 1 - q] == y[y.length - 1 - q]) {
    q++;
  }
  final m = x.sublist(p, x.length - q), n = y.sublist(p, y.length - q);
  Change same(String s) => (kind: Kind.same, text: s);
  Change add(String s) => (kind: Kind.add, text: s);
  Change del(String s) => (kind: Kind.del, text: s);
  final mid = <Change>[];
  if (m.length * n.length > 1000000) {
    mid.addAll([...m.map(del), ...n.map(add)]);
  } else {
    final l = List.generate(m.length + 1, (_) => List.filled(n.length + 1, 0));
    for (var i = m.length - 1; i >= 0; i--) {
      for (var j = n.length - 1; j >= 0; j--) {
        l[i][j] = m[i] == n[j] ? l[i + 1][j + 1] + 1 : max(l[i + 1][j], l[i][j + 1]);
      }
    }
    var i = 0, j = 0;
    while (i < m.length || j < n.length) {
      if (i < m.length && j < n.length && m[i] == n[j]) {
        mid.add(same(m[i++]));
        j++;
      } else if (i < m.length && (j >= n.length || l[i + 1][j] >= l[i][j + 1])) {
        mid.add(del(m[i++]));
      } else {
        mid.add(add(n[j++]));
      }
    }
  }
  return [...x.sublist(0, p).map(same), ...mid, ...x.sublist(x.length - q).map(same)];
}

List<double> numbers(String t) => RegExp(r'\d+(\.\d+)?').allMatches(t.replaceAllMapped(RegExp(r'(\d),(?=\d{3}\b)'), (m) => m[1]!)).map((m) => double.parse(m[0]!)).toList();

/// Should this change raise an alert?
bool matches(Json? condition, String newText, List<Change> changes) {
  final value = '${condition?['value'] ?? ''}', needle = value.toLowerCase(), hay = newText.toLowerCase();
  final limit = double.tryParse(value) ?? double.nan;
  switch (condition?['type'] ?? 'any') {
    case 'contains':
      return hay.contains(needle);
    case 'not_contains':
      return !hay.contains(needle);
    case 'added':
      return changes.where((c) => c.kind == Kind.add).map((c) => c.text).join('\n').toLowerCase().contains(needle);
    case 'regex':
      return RegExp(value, caseSensitive: false, multiLine: true).hasMatch(newText);
    case 'below':
      return numbers(newText).any((v) => v < limit);
    case 'above':
      return numbers(newText).any((v) => v > limit);
    default:
      return true;
  }
}

final _wall = RegExp(
  r'just a moment|attention required|verify(ing)? (that )?you are (a )?human|are you (a )?(human|robot)|not a robot|checking your browser|unusual traffic|security check|pardon our interruption|access (is |to this page (is |has been ))?denied|you have been blocked|enable javascript and cookies to continue',
  caseSensitive: false,
);

/// Is this a "prove you are human" or refusal page? When unsure, answers no, so a real change still alerts.
bool isBlocked({int status = 200, String title = '', String text = '', bool captcha = false}) {
  if (status == 403 || status == 429) return true;
  final length = clean(text).length;
  return length < 1500 && _wall.hasMatch('$title\n$text') || captcha && length < 400;
}

/// After a failed check: quick quiet retries, then one warning. A site that refuses us gets longer and longer gaps. Wait is in seconds.
({int fails, int wait, bool warn}) afterFail({required int fails, required bool down, required int interval, required bool blocked}) {
  final n = fails + 1;
  final wait = blocked
      ? (n == 1 ? 600 : max(interval, min(3600, 600 * pow(2, min(n - 1, 9)).toInt())))
      : n < 3
      ? min(60, interval)
      : interval;
  return (fails: n, wait: wait, warn: !down && n >= (blocked ? 2 : 3));
}

/// One watched page. Wraps the same JSON the desktop app stores, so both sides understand it.
class Monitor {
  Monitor(this.data);
  final Json data;

  String get id => data['id'];
  String get name => data['name'] ?? '';
  String get url => data['url'] ?? '';
  String get tag => data['tag'] ?? '';
  bool get isApp => data['mode'] == 'app';
  String get package => data['app']?['package'] ?? '';
  String get appName => data['app']?['name'] ?? '';
  List<Json> get steps => ((data['steps'] ?? const []) as List).cast<Json>();
  String? get waiting => data['waiting']; // why an app check is being put off
  bool get raw => data['mode'] == 'raw';
  int get interval => (data['interval'] as num?)?.toInt() ?? 600;
  bool get paused => data['paused'] == true;
  bool get blocked => data['blocked'] == true;
  bool get down => data['down'] == true;
  bool get everyCheck => data['everyCheck'] == true;
  int get fails => (data['fails'] as num?)?.toInt() ?? 0;
  int get unread => (data['unread'] as num?)?.toInt() ?? 0;
  String? get error => data['error'];
  String? get text => data['text'];
  String? get shot => data['shot'];
  bool get captured => data['captured'] ?? text != null;
  List<Json> get history => ((data['history'] ?? const []) as List).cast<Json>();
  int get changes => data['changes'] ?? history.length;
  List<String> get include => ((data['include'] ?? const []) as List).cast<String>();
  List<String> get exclude => ((data['exclude'] ?? const []) as List).cast<String>();
  int time(String key) => (data[key] as num?)?.toInt() ?? 0;
  int get nextAt => data['retryAt'] != null ? time('retryAt') : time('checkedAt') + interval * 1000;
}

int nowMs() => DateTime.now().millisecondsSinceEpoch;

String ago(int t, [int? now]) {
  if (t == 0) return 'Never';
  final s = ((now ?? nowMs()) - t) ~/ 1000;
  if (s < 60) return 'Just now';
  if (s < 3600) return '${s ~/ 60} min ago';
  return s < 86400 ? '${s ~/ 3600} h ago' : '${s ~/ 86400} d ago';
}

const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
String when(int t) {
  final d = DateTime.fromMillisecondsSinceEpoch(t), h = d.hour % 12 == 0 ? 12 : d.hour % 12;
  return '${_months[d.month - 1]} ${d.day}, ${d.year}, $h:${'${d.minute}'.padLeft(2, '0')} ${d.hour < 12 ? 'AM' : 'PM'}';
}

/// Checks what was typed in the editor and returns clean fields, or throws a [FormatException] to show.
Json cleanFields(Json data) {
  final app = data['mode'] == 'app' ? data['app'] as Map? : null;
  if (data['mode'] == 'app' && app == null) throw const FormatException('Choose an app first');
  final url = app == null ? '${data['url'] ?? ''}'.trim() : 'app://${app['package']}', uri = Uri.tryParse(url);
  if (app == null && (uri == null || !RegExp(r'^https?://', caseSensitive: false).hasMatch(url) || uri.host.isEmpty)) {
    throw const FormatException('The address must start with http:// or https://');
  }
  final condition = (data['condition'] as Map?)?.cast<String, dynamic>() ?? {'type': 'any'};
  if (condition['type'] == 'regex') {
    try {
      RegExp('${condition['value']}');
    } on FormatException {
      throw const FormatException('That pattern is not valid');
    }
  }
  final name = '${data['name'] ?? ''}'.trim();
  return {
    'name': name.isNotEmpty ? name : (app == null ? uri!.host : app['name']),
    'url': url,
    'mode': app != null
        ? 'app'
        : data['mode'] == 'raw'
        ? 'raw'
        : 'page',
    if (app != null) ...{'app': app, 'steps': data['steps'] ?? <Json>[]},
    'include': data['include'] ?? <String>[],
    'exclude': data['exclude'] ?? <String>[],
    'interval': max(app == null ? 30 : 300, (data['interval'] as num?)?.toInt() ?? 600),
    'delay': min(60, max(0, (data['delay'] as num?)?.toInt() ?? 3)),
    'condition': condition,
    'webhook': data['webhook'] ?? '',
    'tag': '${data['tag'] ?? ''}'.trim(),
    'everyCheck': data['everyCheck'] == true,
  };
}

/// For app screens: keeps the lines that contain any of [only] (all when empty), without those that contain any of [skip].
String pickLines(List<String> lines, List<String> only, List<String> skip) {
  bool has(String line, List<String> words) => words.any((w) => line.toLowerCase().contains(w.toLowerCase()));
  final all = clean(lines.join('\n')).split('\n').where((l) => (only.isEmpty || has(l, only)) && !has(l, skip));
  if (all.isEmpty && only.isNotEmpty) return 'None of your lines are on the screen';
  return all.join('\n');
}
