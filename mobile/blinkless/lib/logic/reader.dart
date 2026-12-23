import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:app_screens/app_screens.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';

import 'checker.dart';
import 'core.dart';

// Same as the desktop app: the text of the watched parts, where they are, and what is needed to spot a block page.
String _extract(List<String> include, List<String> exclude) =>
    '''(() => {
  const inc = ${jsonEncode(include)}, exc = ${jsonEncode(exclude)};
  const roots = inc.length ? inc.flatMap(s => [...document.querySelectorAll(s)]) : [document.body];
  const hidden = exc.flatMap(s => [...document.querySelectorAll(s)]).map(e => [e, e.style.display]);
  hidden.forEach(([e]) => e.style.display = 'none');
  const text = roots.map(e => e.innerText || e.textContent || '').join('\\n');
  hidden.forEach(([e, d]) => e.style.display = d);
  roots[0]?.scrollIntoView({ block: 'start', behavior: 'instant' });
  const boxes = roots.map(e => e.getBoundingClientRect()).filter(b => b.width && b.height);
  const x = Math.max(0, Math.min(...boxes.map(b => b.left))), y = Math.max(0, Math.min(...boxes.map(b => b.top)));
  const box = boxes.length ? [x, y, Math.min(innerWidth, Math.max(...boxes.map(b => b.right))) - x, Math.min(innerHeight, Math.max(...boxes.map(b => b.bottom))) - y] : null;
  const captcha = [...document.querySelectorAll('iframe[src*="captcha"],iframe[src*="challenges.cloudflare.com"],iframe[src*="geo.captcha-delivery.com"]')].some(f => f.offsetWidth > 100 && f.offsetHeight > 40);
  return JSON.stringify({ found: roots.length, text, box, width: innerWidth, title: document.title, page: (document.body?.innerText || '').slice(0, 5000), captcha });
})()''';

const _view = Size(412, 1400);

InAppWebViewSettings pageSettings() => InAppWebViewSettings(
  mediaPlaybackRequiresUserGesture: true,
  javaScriptCanOpenWindowsAutomatically: false,
  supportMultipleWindows: false,
  allowFileAccess: false,
  allowContentAccess: false,
  geolocationEnabled: false,
  useShouldOverrideUrlLoading: true,
);

/// Pages may only move to other web pages, never open apps.
Future<NavigationActionPolicy> webOnly(NavigationAction a) async =>
    const {'http', 'https', 'about', 'data', 'blob'}.contains(a.request.url?.scheme) ? NavigationActionPolicy.ALLOW : NavigationActionPolicy.CANCEL;

ReadError _refused([int? status]) => ReadError('The site blocked the check${status == null ? '' : ' (HTTP $status)'}', blocked: true);

Future<ReadResult> readPage(Monitor m) => m.isApp
    ? _readApp(m)
    : m.raw
    ? readRaw(m)
    : _readWeb(m);

/// The chosen screen of an installed app.
Future<ReadResult> _readApp(Monitor m) async {
  try {
    final r = await readScreen(m.package, m.appName, m.steps, delay: m.data['delay'] ?? 3);
    return ReadResult(pickLines(r.lines, m.include, m.exclude), r.image);
  } on ScreenError catch (e) {
    throw ReadError(e.message, retry: e.retry);
  }
}

/// JSON, RSS and plain text.
Future<ReadResult> readRaw(Monitor m) async {
  final client = HttpClient()..connectionTimeout = const Duration(seconds: 20);
  try {
    final res = await (await client.getUrl(Uri.parse(m.url))).close().timeout(const Duration(seconds: 45));
    if (isBlocked(status: res.statusCode)) throw _refused(res.statusCode);
    if (res.statusCode >= 400) throw ReadError('HTTP ${res.statusCode}');
    return ReadResult(clean(await res.transform(const Utf8Decoder(allowMalformed: true)).join().timeout(const Duration(seconds: 45))));
  } finally {
    client.close(force: true);
  }
}

Future<ReadResult> _readWeb(Monitor m) async {
  final loaded = Completer<void>();
  var status = 200;
  void fail(String why) => loaded.isCompleted ? null : loaded.completeError(ReadError(why));
  final web = HeadlessInAppWebView(
    initialUrlRequest: URLRequest(url: WebUri(m.url)),
    initialSize: _view,
    initialSettings: pageSettings(),
    shouldOverrideUrlLoading: (_, a) => webOnly(a),
    onPermissionRequest: (_, r) async => PermissionResponse(resources: r.resources, action: PermissionResponseAction.DENY),
    onReceivedHttpError: (_, request, response) {
      if (request.isForMainFrame ?? false) status = response.statusCode ?? status;
    },
    onReceivedError: (_, request, error) {
      if ((request.isForMainFrame ?? false) && error.type != WebResourceErrorType.CANCELLED) fail(error.description);
    },
    onLoadStop: (_, _) => loaded.isCompleted ? null : loaded.complete(),
  );
  try {
    await web.run().timeout(const Duration(seconds: 20));
    if (Platform.isAndroid) await sizeHiddenPages().catchError((_) {}); // only the picture depends on it
    await loaded.future.timeout(const Duration(seconds: 45));
    await Future.delayed(Duration(seconds: m.data['delay'] ?? 3));
    if (isBlocked(status: status)) throw _refused(status);
    final controller = web.webViewController!;
    final answer = await controller.evaluateJavascript(source: _extract(m.include, m.exclude)).timeout(const Duration(seconds: 15));
    if (answer is! String) throw ReadError('The page could not be read');
    final r = jsonDecode(answer) as Json, text = clean(r['text']);
    final gotPart = m.include.isNotEmpty && text.isNotEmpty; // the part you picked is there, so this is the real page
    if (!gotPart && isBlocked(title: r['title'] ?? '', text: r['page'] ?? '', captcha: r['captcha'] == true)) throw _refused();
    if (status >= 400) throw ReadError('HTTP $status');
    if (r['found'] == 0) throw ReadError('Selector matched nothing on the page');
    return ReadResult(text, await _screenshot(controller, r));
  } finally {
    await web.dispose();
  }
}

Future<List<int>?> _screenshot(InAppWebViewController c, Json r) async {
  final box = (r['box'] as List?)?.cast<num>();
  if (box == null || box[2] < 1 || box[3] < 1) return null;
  final scale = _view.width / (r['width'] as num); // page pixels to view pixels
  try {
    await Future.delayed(const Duration(milliseconds: 300)); // let the scroll settle
    return await c
        .takeScreenshot(
          screenshotConfiguration: ScreenshotConfiguration(
            compressFormat: CompressFormat.JPEG,
            quality: 75,
            rect: InAppWebViewRect(x: box[0] * scale, y: box[1] * scale, width: box[2] * scale, height: box[3] * scale),
          ),
        )
        .timeout(const Duration(seconds: 15));
  } catch (_) {
    return null; // the text check still counts
  }
}
