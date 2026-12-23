import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../logic/app.dart';
import '../logic/core.dart';
import 'detail.dart';
import 'editor.dart';
import 'look.dart';
import 'settings.dart';

String status(Source s, Monitor m) => s.checking.contains(m.id)
    ? 'checking'
    : m.paused || s.paused
    ? 'paused'
    : m.error != null
    ? 'error'
    : m.unread > 0
    ? 'new'
    : 'ok';

String statusLabel(Source s, Monitor m) => switch (status(s, m)) {
  'checking' => 'Checking',
  'paused' => 'Paused',
  'new' => '${m.unread} new change${m.unread > 1 ? 's' : ''}',
  'error' =>
    m.blocked
        ? 'Site blocked us'
        : m.down
        ? 'Not working'
        : 'Retrying',
  _ => m.waiting != null ? 'Waiting' : 'Watching',
};

/// How the owl feels about a monitor.
String moodOf(Source s, Monitor m) {
  final now = nowMs() + s.clockOffset;
  return switch (status(s, m)) {
    'checking' => m.captured ? 'searching' : 'loading',
    'paused' => 'sleeping',
    'error' =>
      m.blocked
          ? 'angry'
          : !m.down
          ? 'thinking'
          : RegExp('Selector matched nothing|^Couldn.t find').hasMatch(m.error!)
          ? 'confused'
          : 'error',
    'new' => 'alert',
    _ =>
      now - m.time('checkedAt') < 6000
          ? 'success'
          : m.time('changedAt') > 0 && now - m.time('changedAt') > 7 * 864e5
          ? 'bored'
          : 'idle',
  };
}

class HomeScreen extends StatefulWidget {
  const HomeScreen(this.app, {super.key});
  final Blinkless app;
  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  late final _ticker = Timer.periodic(const Duration(seconds: 30), (_) => setState(() {}));
  String _query = '';
  @override
  void initState() {
    super.initState();
    _ticker.isActive;
  }

  @override
  void dispose() {
    _ticker.cancel();
    super.dispose();
  }

  void _go(Widget screen) => Navigator.push(context, MaterialPageRoute(builder: (_) => screen));

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.app,
    builder: (context, _) {
      final app = widget.app, source = app.source, ink = Tone.of(context), all = source.monitors;
      final found = all.where((m) => '${m.name} ${m.tag}'.toLowerCase().contains(_query.toLowerCase())).toList();
      final waiting = app.showPc && !app.pc!.loaded;
      return Scaffold(
        body: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 10, 14, 6),
                child: Row(children: [const Wordmark(), const Spacer(), RoundButton('sliders', 'Settings', () => _go(SettingsScreen(app)))]),
              ),
              if (app.pc != null) Padding(padding: const EdgeInsets.fromLTRB(16, 4, 16, 6), child: _Switcher(app)),
              if (source.problem != null) _Notice(source.problem!) else if (source.offline) const _Notice('No internet. Checks are waiting.'),
              Expanded(
                child: waiting
                    ? Center(child: Owl(source.problem == null ? 'loading' : 'sleeping', size: 180))
                    : all.isEmpty
                    ? _Empty(pc: app.showPc, onAdd: () => _go(EditorScreen(source)))
                    : RefreshIndicator(
                        color: ink.text,
                        backgroundColor: ink.raise,
                        onRefresh: () async => attempt(context, source.checkAll),
                        child: ListView(
                          physics: const AlwaysScrollableScrollPhysics(),
                          padding: const EdgeInsets.fromLTRB(16, 6, 16, 110),
                          children: [
                            if (all.length > 5)
                              Padding(
                                padding: const EdgeInsets.only(bottom: 10),
                                child: TextField(
                                  onChanged: (v) => setState(() => _query = v),
                                  style: ink.body(),
                                  decoration: const InputDecoration(hintText: 'Search name or tag'),
                                ),
                              ),
                            for (final m in found) Padding(padding: const EdgeInsets.only(bottom: 8), child: _Row(source, m, () => _go(DetailScreen(app, source, m.id)))),
                            if (found.isEmpty)
                              Padding(
                                padding: const EdgeInsets.only(top: 40),
                                child: Column(
                                  children: [
                                    const Owl('confused', size: 120),
                                    const SizedBox(height: 10),
                                    Text('No monitor matches.', style: ink.body(ink.muted)),
                                  ],
                                ),
                              ),
                          ],
                        ),
                      ),
              ),
            ],
          ),
        ),
        floatingActionButtonLocation: FloatingActionButtonLocation.centerFloat,
        floatingActionButton: waiting || all.isEmpty
            ? null
            : Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Pill('New monitor', icon: 'plus', look: Look.primary, onTap: () => _go(EditorScreen(source))),
                  const SizedBox(width: 8),
                  Pill('Check all', icon: 'refresh', onTap: () => attempt(context, source.checkAll)),
                ],
              ),
      );
    },
  );
}

class _Switcher extends StatelessWidget {
  const _Switcher(this.app);
  final Blinkless app;
  @override
  Widget build(BuildContext context) {
    final ink = Tone.of(context);
    Widget side(String text, bool pc) {
      final on = app.showPc == pc;
      return Expanded(
        child: Semantics(
          selected: on,
          button: true,
          child: Material(
            color: on ? ink.text : Colors.transparent,
            shape: const StadiumBorder(),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: () => app.show(pc: pc),
              child: SizedBox(
                height: 44,
                child: Center(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    child: Text(
                      text,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: ink.strong(14).copyWith(color: on ? ink.bg : ink.text),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.all(4),
      decoration: ShapeDecoration(color: ink.tile, shape: const StadiumBorder()),
      child: Row(children: [side('This phone', false), side(app.pc!.link.name, true)]),
    );
  }
}

class _Notice extends StatelessWidget {
  const _Notice(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(16, 4, 16, 6),
    child: Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(color: Tone.of(context).red, borderRadius: BorderRadius.circular(18)),
      child: Semantics(liveRegion: true, child: Text(text, style: Tone.of(context).body(Colors.white, 14))),
    ),
  );
}

class _Empty extends StatelessWidget {
  const _Empty({required this.pc, required this.onAdd});
  final bool pc;
  final VoidCallback onAdd;
  @override
  Widget build(BuildContext context) {
    final ink = Tone.of(context);
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(28),
        child: Column(
          children: [
            const Owl('happy', size: 190),
            const SizedBox(height: 22),
            Text('No pages yet', style: ink.title(28)),
            const SizedBox(height: 8),
            Text('Add a page. ${pc ? 'Your PC' : 'This phone'} checks it and alerts you when it changes.', textAlign: TextAlign.center, style: ink.body(ink.muted)),
            const SizedBox(height: 22),
            Pill('Add your first page', icon: 'plus', look: Look.primary, onTap: onAdd),
          ],
        ),
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row(this.source, this.m, this.onTap);
  final Source source;
  final Monitor m;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final ink = Tone.of(context), s = status(source, m), alarm = s == 'error' || s == 'new';
    return Tile(
      onTap: onTap,
      padding: const EdgeInsets.fromLTRB(12, 12, 18, 12),
      child: Row(
        children: [
          Owl(moodOf(source, m), size: 54),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(m.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: ink.strong(16)),
                Label('${s == 'ok' ? ago(m.time('checkedAt'), nowMs() + source.clockOffset) : statusLabel(source, m)}${m.tag.isEmpty ? '' : ' / ${m.tag}'}', color: alarm ? ink.red : null),
              ],
            ),
          ),
          if (m.unread > 0) Text('${m.unread}', style: ink.dot(26)),
        ],
      ),
    );
  }
}
