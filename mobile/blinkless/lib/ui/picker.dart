import 'dart:convert';

import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:material_ui/material_ui.dart';

import '../logic/reader.dart';
import 'look.dart';

// The desktop app's picker, for touch. The buttons are in the app, not on the page.
const _script = r'''(() => {
  if (window.__pick) return;
  const picked = new Map(), unique = s => document.querySelectorAll(s).length === 1;
  const selector = el => {
    const path = [];
    for (let e = el; e && e.nodeType === 1 && e !== document.documentElement; e = e.parentElement) {
      if (e.id && unique('#' + CSS.escape(e.id))) { path.unshift('#' + CSS.escape(e.id)); break; }
      let part = e.localName, i = 1;
      for (let s = e; (s = s.previousElementSibling);) if (s.localName === e.localName) i++;
      path.unshift(e === document.body ? part : `${part}:nth-of-type(${i})`);
    }
    return path.join(' > ');
  };
  window.__pick = { on: true, get: () => JSON.stringify([...picked.values()]) };
  const swallow = e => { if (window.__pick.on) { e.preventDefault(); e.stopImmediatePropagation(); } };
  for (const t of ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'submit']) document.addEventListener(t, e => { if (window.__pick.on) e.stopImmediatePropagation(); }, true);
  document.addEventListener('click', e => {
    if (!window.__pick.on) return;
    swallow(e);
    const el = e.target;
    if (picked.has(el)) { picked.delete(el); el.style.outline = ''; }
    else { picked.set(el, selector(el)); el.style.outline = '3px solid #f0323c'; }
    window.flutter_inappwebview.callHandler('count', picked.size);
  }, true);
})()''';

class PickerScreen extends StatefulWidget {
  const PickerScreen(this.url, {super.key});
  final String url;
  @override
  State<PickerScreen> createState() => _PickerScreenState();
}

class _PickerScreenState extends State<PickerScreen> {
  InAppWebViewController? _web;
  int _count = 0;
  bool _selecting = false, _loading = true;

  Future<void> _mode(bool selecting) async {
    setState(() => _selecting = selecting);
    await _web?.evaluateJavascript(source: selecting ? '$_script; window.__pick.on = true;' : 'if (window.__pick) window.__pick.on = false;');
  }

  Future<void> _done() async {
    final r = await _web?.evaluateJavascript(source: 'window.__pick ? window.__pick.get() : "[]"');
    if (mounted) Navigator.pop(context, r is String ? (jsonDecode(r) as List).cast<String>() : <String>[]);
  }

  @override
  Widget build(BuildContext context) {
    final ink = Tone.of(context);
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: InAppWebView(
                initialUrlRequest: URLRequest(url: WebUri(widget.url)),
                initialSettings: pageSettings(),
                shouldOverrideUrlLoading: (_, a) => webOnly(a),
                onPermissionRequest: (_, r) async => PermissionResponse(resources: r.resources, action: PermissionResponseAction.DENY),
                onWebViewCreated: (c) => _web = c
                  ..addJavaScriptHandler(
                    handlerName: 'count',
                    callback: (a) {
                      if (mounted && a.firstOrNull is int) setState(() => _count = a.first);
                    },
                  ),
                onLoadStart: (_, _) => setState(() {
                  _loading = true;
                  _count = 0;
                }),
                onLoadStop: (_, _) {
                  setState(() => _loading = false);
                  _mode(_selecting);
                },
              ),
            ),
            Container(
              color: ink.bg,
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    _loading
                        ? 'Loading the page'
                        : _selecting
                        ? 'Tap the parts to watch ($_count selected)'
                        : 'Close any cookie or location messages, then select.',
                    style: ink.body(),
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      if (_count > 0) Pill('Use selection', icon: null, look: Look.primary, onTap: _done),
                      Pill(_selecting ? 'Browse the page' : 'Start selecting', icon: _selecting ? null : 'pointer', look: _selecting ? Look.plain : Look.primary, onTap: () => _mode(!_selecting)),
                      Pill('Cancel', icon: null, onTap: () => Navigator.pop(context)),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
