import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:cryptography/cryptography.dart';

import 'core.dart';
import 'store.dart';

class LinkError implements Exception {
  LinkError(this.message);
  final String message;
  @override
  String toString() => message;
}

/// Talks to the desktop app over the local network. Every message is sealed with the key from the pairing code (AES-256-GCM).
class PcLink {
  PcLink({required this.hosts, required this.port, required this.key, required this.name, this.timeout = const Duration(seconds: 3)});
  List<String> hosts;
  final int port;
  final String key, name;
  final Duration timeout;
  final _aes = AesGcm.with256bits(); // makes a fresh random nonce for every message
  late final _secret = SecretKey(base64Url.decode(base64Url.normalize(key)));
  String? _session, _host;

  static PcLink fromCode(String code) {
    final u = Uri.tryParse(code.trim()), q = u?.queryParameters ?? {};
    final port = int.tryParse(q['p'] ?? ''), key = q['k'] ?? '', hosts = (q['h'] ?? '').split(',').where((h) => h.isNotEmpty).toList();
    if (u?.scheme != 'blinkless' || port == null || hosts.isEmpty || key.length != 43) throw LinkError('This is not a Blinkless pairing code.');
    return PcLink(hosts: hosts, port: port, key: key, name: q['n'] ?? 'PC');
  }

  static PcLink? fromStore(Store s) {
    final pc = s.pc;
    return pc == null ? null : PcLink(hosts: (pc['hosts'] as List).cast<String>(), port: pc['port'], key: pc['key'], name: pc['name']);
  }

  Json toJson() => {'hosts': hosts, 'port': port, 'key': key, 'name': name};

  Future<dynamic> call(String name, [Object? arg]) async {
    var answer = await _send(name, arg);
    if (answer['session'] != null) {
      // the PC app started again since we last spoke
      _session = answer['session'];
      answer = await _send(name, arg);
    }
    if (answer['error'] != null) throw LinkError(answer['error']);
    return answer['ok'];
  }

  Future<Json> _send(String name, Object? arg) async {
    final box = await _aes.encrypt(utf8.encode(jsonEncode({'s': _session, 'n': Store.newId(), 'name': name, 'arg': arg})), secretKey: _secret, aad: utf8.encode('req'));
    final reply = await _post(box.concatenation());
    final aad = 'res${box.nonce.map((b) => b.toRadixString(16).padLeft(2, '0')).join()}';
    try {
      final plain = await _aes.decrypt(SecretBox.fromConcatenation(reply, nonceLength: 12, macLength: 16), secretKey: _secret, aad: utf8.encode(aad));
      return jsonDecode(utf8.decode(plain));
    } on SecretBoxAuthenticationError {
      throw LinkError('Your PC did not recognise this phone. Scan the code again.');
    }
  }

  Future<Uint8List> _post(List<int> body) async {
    final first = _host;
    for (final host in {?first, ...hosts}) {
      final client = HttpClient()
        ..connectionTimeout = timeout
        ..findProxy = (_) => 'DIRECT';
      try {
        final req = await client.postUrl(Uri(scheme: 'http', host: host, port: port, path: '/')).timeout(timeout);
        req.contentLength = body.length;
        req.add(body);
        final res = await req.close().timeout(const Duration(seconds: 15));
        final bytes = BytesBuilder();
        await res.forEach(bytes.add).timeout(const Duration(seconds: 15));
        if (res.statusCode == 403) throw LinkError('Your PC did not recognise this phone. Scan the code again.');
        if (res.statusCode != 200) continue;
        _host = host;
        return bytes.takeBytes();
      } on IOException {
        continue;
      } on TimeoutException {
        continue;
      } finally {
        client.close(force: true);
      }
    }
    _host = null;
    throw LinkError("Can't reach $name. Check that Blinkless is open there and both are on the same Wi-Fi.");
  }
}

/// Alerts the PC raised since the last look. Remembers where it got to.
Future<List<Json>> newPcAlerts(Store store, PcLink link) async {
  final after = store.pc?['after'];
  final r = await link.call('alerts', {'after': after}) as Json;
  final List<String> hosts = ((await link.call('hosts')) as List).cast<String>();
  final last = r['last'] as int;
  store.update(() {
    if (store.pc?['key'] == link.key) store.pc!.addAll({'after': last, 'hosts': hosts});
  });
  link.hosts = hosts;
  if (after is int && last < after) return []; // the PC's data was reset
  return (r['alerts'] as List).cast<Json>();
}
