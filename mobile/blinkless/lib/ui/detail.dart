import 'dart:async';
import 'dart:math';
import 'dart:typed_data';

import 'package:app_screens/app_screens.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../logic/app.dart';
import '../logic/core.dart';
import 'editor.dart';
import 'home.dart';
import 'look.dart';

class DetailScreen extends StatefulWidget {
  const DetailScreen(this.app, this.source, this.id, {super.key});
  final Blinkless app;
  final Source source;
  final String id;
  @override
  State<DetailScreen> createState() => _DetailScreenState();
}

class _DetailScreenState extends State<DetailScreen> {
  static const _petted = ['love', 'laughing', 'wink', 'surprised', 'flinch', 'angry'];
  late final Timer _clock;
  Monitor? _full;
  final _open = <int>{};
  int _pets = 0, _petUntil = 0;
  bool _loading = false;
  Source get _s => widget.source;

  @override
  void initState() {
    super.initState();
    _clock = Timer.periodic(const Duration(seconds: 1), (_) => setState(() {}));
    _s.addListener(_load);
    _load();
    unawaited(_s.seen(widget.id).catchError((_) {}));
  }

  @override
  void dispose() {
    _clock.cancel();
    _s.removeListener(_load);
    super.dispose();
  }

  Future<void> _load() async {
    if (_loading) return;
    _loading = true;
    try {
      final m = await _s.full(widget.id);
      if (mounted && m != null) setState(() => _full = m);
    } catch (_) {
      // the notice on the home screen says why
    } finally {
      _loading = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final ink = Tone.of(context), m = _s.find(widget.id);
    if (m == null) {
      return Scaffold(
        body: SafeArea(
          child: Align(
            alignment: Alignment.topLeft,
            child: Padding(padding: const EdgeInsets.all(14), child: _back()),
          ),
        ),
      );
    }
    final s = status(_s, m), now = nowMs() + _s.clockOffset, petted = nowMs() < _petUntil;
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 8),
              child: Row(
                children: [
                  _back(),
                  const Spacer(),
                  RoundButton('edit', 'Edit', () => _push(EditorScreen(_s, monitor: _full ?? m))),
                ],
              ),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 6, 16, 32),
                children: [
                  Text(m.name, style: ink.title(29)),
                  InkWell(
                    onTap: () => attempt(context, () => m.isApp ? openApp(m.package) : launchUrl(Uri.parse(m.url), mode: LaunchMode.externalApplication)),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      child: Row(
                        children: [
                          Flexible(
                            child: Text(m.isApp ? m.appName : m.url, maxLines: 1, overflow: TextOverflow.ellipsis, style: ink.body(ink.muted, 14)),
                          ),
                          const SizedBox(width: 6),
                          Glyph('open', color: ink.muted, size: 16),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Tile(
                    onTap: () => setState(() {
                      _pets++;
                      _petUntil = nowMs() + 2600;
                    }),
                    child: Column(
                      children: [
                        Owl(petted ? _petted[(_pets - 1) % _petted.length] : moodOf(_s, m), size: 190),
                        const SizedBox(height: 18),
                        Label(statusLabel(_s, m), color: s == 'error' ? ink.red : ink.text),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                  _Next(m, s, now),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      _stat('Changes', Text('${m.changes}', style: ink.dot(30))),
                      const SizedBox(width: 10),
                      _stat('Changed', Text(ago(m.time('changedAt'), now), style: ink.strong())),
                      const SizedBox(width: 10),
                      _stat('Checked', Text(ago(m.time('checkedAt'), now), style: ink.strong())),
                    ],
                  ),
                  if (m.waiting != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 14),
                      child: Text('${m.waiting}.', style: ink.body(ink.muted, 14)),
                    ),
                  if (m.error != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 14),
                      child: Text(_problem(m), style: ink.body(ink.red, 14)),
                    ),
                  const SizedBox(height: 16),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      Pill('Check now', icon: 'refresh', look: Look.primary, onTap: () => attempt(context, () => _s.check(m.id))),
                      Pill(m.paused ? 'Resume' : 'Pause', icon: m.paused ? 'play' : 'pause', onTap: () => attempt(context, () => _s.pause(m.id))),
                      Pill(
                        'Clear history',
                        icon: 'clear',
                        onTap: () async {
                          if (await confirm(context, 'Clear the change history?', 'Clear history') && context.mounted) await attempt(context, () => _s.clearHistory(m.id));
                        },
                      ),
                      Pill(
                        'Delete',
                        icon: 'trash',
                        look: Look.danger,
                        onTap: () async {
                          if (!await confirm(context, 'Delete “${m.name}”?', 'Delete', mood: 'sad') || !context.mounted) return;
                          if (await attempt(context, () => _s.remove(m.id)) && context.mounted) Navigator.pop(context);
                        },
                      ),
                    ],
                  ),
                  ..._history(ink),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _back() => RoundButton('back', 'Back', () => Navigator.pop(context));
  void _push(Widget w) => Navigator.push(context, MaterialPageRoute(builder: (_) => w));
  Widget _stat(String label, Widget value) => Expanded(
    child: Tile(
      padding: const EdgeInsets.all(14),
      child: SizedBox(
        height: 66,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Label(label),
            FittedBox(fit: BoxFit.scaleDown, child: value),
          ],
        ),
      ),
    ),
  );

  String _problem(Monitor m) {
    final fix = m.isApp && m.error!.startsWith("Couldn't find") ? ' If the app has changed, tap Edit, then Show it again.' : '';
    final last = m.time('goodAt') > 0 ? ' Last good check: ${when(m.time('goodAt'))}.' : '';
    if (m.blocked) return '${m.error}, or asked if you are human. Blinkless is checking less often and will keep trying.$last You can open the page in your browser to see it.';
    return m.down
        ? "Blinkless can't check this ${m.isApp ? 'app' : 'page'}: ${m.error}.$last It will keep trying.$fix"
        : 'The last check failed: ${m.error}. ${m.isApp ? 'It will try again later.' : 'Trying again shortly.'}$fix';
  }

  List<Widget> _history(Tone ink) {
    final m = _full;
    if (m == null) return [const SizedBox(height: 40), const Center(child: Owl('loading', size: 90))];
    Widget heading(String t) => Padding(padding: const EdgeInsets.only(top: 28, bottom: 10), child: Label(t));
    return [
      heading('Change history'),
      if (m.history.isEmpty) Text('No changes yet. The first one will appear here.', style: ink.body(ink.muted)),
      for (final (i, h) in m.history.indexed)
        Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: _Entry(_s, m, h, open: _open.contains(h['at']) != (i == 0), onTap: () => setState(() => _open.remove(h['at']) || _open.add(h['at']))),
        ),
      heading('What Blinkless sees now'),
      Tile(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (m.shot != null) Padding(padding: const EdgeInsets.only(bottom: 14), child: Shot(_s, m.id, m.shot!, 'Latest')),
            ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 340),
              child: SingleChildScrollView(child: SelectableText(m.text ?? 'Not captured yet.', style: ink.mono())),
            ),
          ],
        ),
      ),
    ];
  }
}

class _Next extends StatelessWidget {
  const _Next(this.m, this.s, this.now);
  final Monitor m;
  final String s;
  final int now;
  @override
  Widget build(BuildContext context) {
    const count = 24;
    final ink = Tone.of(context), total = max(1000, m.nextAt - m.time('checkedAt')), left = max(0, m.nextAt - now), sec = (left / 1000).ceil(), h = sec ~/ 3600;
    String two(int n) => '$n'.padLeft(2, '0');
    final time = s == 'paused'
        ? '--:--'
        : s == 'checking'
        ? '00:00'
        : '${h > 0 ? '$h:' : ''}${two(sec ~/ 60 % 60)}:${two(sec % 60)}';
    final lit = s == 'paused'
        ? 0
        : s == 'checking'
        ? count
        : ((1 - left / total) * count).floor();
    return Tile(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Label('Next check'),
          const SizedBox(height: 12),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Semantics(
              label: time,
              excludeSemantics: true,
              child: Row(
                children: [
                  for (final c in time.split(''))
                    SizedBox(
                      width: c == ':' ? 23 : 40,
                      child: Center(child: Text(c, style: ink.dot(64))),
                    ),
                ],
              ),
            ), // fixed widths stop it jittering
          ),
          const SizedBox(height: 14),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              for (var i = 0; i < count; i++)
                Container(
                  width: 7,
                  height: 7,
                  decoration: BoxDecoration(shape: BoxShape.circle, color: i < lit ? ink.text : ink.off),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

class _Entry extends StatelessWidget {
  const _Entry(this.source, this.m, this.h, {required this.open, required this.onTap});
  final Source source;
  final Monitor m;
  final Json h;
  final bool open;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final ink = Tone.of(context), changes = diff(h['old'], h['text']).where((c) => c.kind != Kind.same).toList();
    int count(Kind k) => changes.where((c) => c.kind == k).length;
    return Tile(
      radius: 20,
      padding: EdgeInsets.zero,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          InkWell(
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
              child: Row(
                children: [
                  Expanded(child: Text(when(h['at']), style: ink.strong())),
                  Label('+${count(Kind.add)} / −${count(Kind.del)}${h['alert'] == true ? '' : ' / no alert'}'),
                ],
              ),
            ),
          ),
          if (open)
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 0, 18, 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (final c in changes.take(200))
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 3),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          SizedBox(width: 20, child: Text(c.kind == Kind.add ? '+' : '−', style: ink.mono(ink.text, 14))),
                          Expanded(
                            child: Text(
                              c.text,
                              style: c.kind == Kind.add ? ink.body() : ink.body(ink.muted).copyWith(decoration: TextDecoration.lineThrough, decorationColor: ink.edge),
                            ),
                          ),
                        ],
                      ),
                    ),
                  for (final (key, label) in [('oldShot', 'Before'), ('shot', 'After')])
                    if (h[key] != null) Padding(padding: const EdgeInsets.only(top: 12), child: Shot(source, m.id, h[key], label)),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

/// A screenshot that opens full screen when tapped.
class Shot extends StatefulWidget {
  const Shot(this.source, this.id, this.name, this.label, {super.key});
  final Source source;
  final String id, name, label;
  @override
  State<Shot> createState() => _ShotState();
}

class _ShotState extends State<Shot> {
  late Future<Uint8List?> _data = _load();
  Future<Uint8List?> _load() => widget.source.shot(widget.id, widget.name).catchError((_) => null);
  @override
  void didUpdateWidget(Shot old) {
    super.didUpdateWidget(old);
    if (old.name != widget.name) _data = _load();
  }

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: _data,
    builder: (context, snap) {
      final ink = Tone.of(context), bytes = snap.data;
      if (bytes == null) return const SizedBox.shrink();
      final image = Image.memory(bytes, gaplessPlayback: true, semanticLabel: '${widget.label} screenshot');
      return Material(
        color: ink.bg,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: ink.line),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => showDialog<void>(
            context: context,
            builder: (c) => Dialog.fullscreen(
              backgroundColor: Colors.black,
              child: SafeArea(
                child: Stack(
                  children: [
                    Positioned.fill(
                      child: InteractiveViewer(maxScale: 6, child: Center(child: image)),
                    ),
                    Positioned(right: 14, top: 10, child: RoundButton('close', 'Close', () => Navigator.pop(c))),
                  ],
                ),
              ),
            ),
          ),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Label(widget.label),
                const SizedBox(height: 6),
                ClipRRect(
                  borderRadius: BorderRadius.circular(8),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxHeight: 260),
                    child: FittedBox(fit: BoxFit.fitWidth, alignment: Alignment.topCenter, clipBehavior: Clip.hardEdge, child: image),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    },
  );
}
