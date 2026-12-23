import 'dart:io';

import 'package:app_screens/app_screens.dart';
import 'package:material_ui/material_ui.dart';

import '../logic/app.dart';
import '../logic/core.dart';
import 'apps.dart';
import 'look.dart';
import 'picker.dart';

const intervals = {30: '30 seconds', 60: '1 minute', 300: '5 minutes', 600: '10 minutes', 900: '15 minutes', 1800: '30 minutes', 3600: '1 hour', 21600: '6 hours', 86400: '1 day'};
const conditions = {
  'any': 'Anything changes',
  'contains': 'It contains',
  'not_contains': 'It no longer contains',
  'added': 'Added text contains',
  'regex': 'Text matches pattern',
  'below': 'A number is below',
  'above': 'A number is above',
};

class EditorScreen extends StatefulWidget {
  const EditorScreen(this.source, {super.key, this.monitor});
  final Source source;
  final Monitor? monitor;
  @override
  State<EditorScreen> createState() => _EditorScreenState();
}

class _EditorScreenState extends State<EditorScreen> {
  late final _m = widget.monitor ?? Monitor({});
  late final _url = TextEditingController(text: _m.isApp ? '' : _m.url), _name = TextEditingController(text: _m.name), _tag = TextEditingController(text: _m.tag);
  late final _include = TextEditingController(text: _m.include.join('\n')), _exclude = TextEditingController(text: _m.exclude.join('\n'));
  late final _delay = TextEditingController(text: '${_m.data['delay'] ?? 3}'), _value = TextEditingController(text: '${_m.data['condition']?['value'] ?? ''}');
  late int _interval = _m.data.isEmpty && _onPhone ? 900 : _m.interval;
  late String _mode = _m.isApp
          ? 'app'
          : _m.raw
          ? 'raw'
          : 'page',
      _type = _m.data['condition']?['type'] ?? 'any';
  late bool _every = _m.everyCheck;
  late Json? _app = _m.data['app'];
  late List<Json>? _steps = _m.isApp ? _m.steps : null; // null: not shown yet
  bool _saving = false;
  bool get _onPhone => widget.source is PhoneSource;

  @override
  void dispose() {
    for (final c in [_url, _name, _tag, _include, _exclude, _delay, _value]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (_mode == 'app' && _app != null && _steps == null) return say(context, 'Show Blinkless the screen first.');
    setState(() => _saving = true);
    final ok = await attempt(
      context,
      () => widget.source.save({
        ..._m.data, // keeps what this screen does not show, such as the PC's webhook
        'url': _url.text, 'name': _name.text, 'tag': _tag.text, 'mode': _mode, 'app': _app, 'steps': _steps, 'interval': _interval, 'delay': num.tryParse(_delay.text) ?? 3,
        'include': lines(_include.text), 'exclude': lines(_exclude.text), 'condition': {'type': _type, 'value': _value.text.trim()}, 'everyCheck': _every, //
      }, widget.monitor?.id),
    );
    if (!mounted) return;
    setState(() => _saving = false);
    if (ok) Navigator.pop(context);
  }

  Future<void> _chooseApp() async {
    final app = await Navigator.push<InstalledApp>(context, MaterialPageRoute(builder: (_) => const AppsScreen()));
    if (app == null || app.package == _app?['package']) return;
    setState(() {
      _app = {'package': app.package, 'name': app.name};
      _steps = null;
    });
  }

  Future<void> _show() async {
    await attempt(context, () async {
      if (!await askForAccess(context)) return;
      final steps = await recordSteps(_app!['package']);
      if (steps != null && mounted) setState(() => _steps = steps);
    });
  }

  Future<void> _pick() async {
    final url = Uri.tryParse(_url.text.trim());
    if (url == null || !url.isScheme('https') && !url.isScheme('http')) return say(context, 'Enter the page address first.');
    final found = await Navigator.push<List<String>>(context, MaterialPageRoute(builder: (_) => PickerScreen('$url')));
    if (found != null && found.isNotEmpty) setState(() => _include.text = found.join('\n'));
  }

  @override
  Widget build(BuildContext context) {
    final ink = Tone.of(context);
    Widget field(String label, Widget child) => Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Label(label), const SizedBox(height: 6), child]),
    );
    Widget text(String label, TextEditingController c, String hint, {TextInputType? type, int lines = 1}) => field(
      label,
      TextField(
        controller: c,
        style: lines > 1 ? ink.mono(ink.text) : ink.body(),
        keyboardType: lines > 1 ? TextInputType.multiline : type,
        autocorrect: false,
        minLines: lines,
        maxLines: lines > 1 ? 6 : 1,
        decoration: InputDecoration(hintText: hint),
      ),
    );
    Widget choose<T>(String label, T value, Map<T, String> options, void Function(T) set) => field(
      label,
      DropdownButtonFormField<T>(
        initialValue: value,
        isExpanded: true,
        icon: Glyph('down', color: ink.muted),
        borderRadius: BorderRadius.circular(16),
        dropdownColor: ink.raise,
        style: ink.body(),
        items: [for (final e in options.entries) DropdownMenuItem(value: e.key, child: Text(e.value))],
        onChanged: (v) => setState(() => set(v as T)),
      ),
    );
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
              child: Row(
                children: [
                  RoundButton('back', 'Cancel', () => Navigator.pop(context)),
                  const SizedBox(width: 14),
                  Expanded(child: Text(widget.monitor == null ? 'New monitor' : 'Edit monitor', style: ink.title(24))),
                ],
              ),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                children: [
                  Tile(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        choose('Source', _mode, {'page': 'Web page', if (_onPhone && Platform.isAndroid || _m.isApp) 'app': 'Installed app', 'raw': 'Raw text (JSON, RSS)'}, (v) {
                          if ((v == 'app') != (_mode == 'app')) {
                            _include.clear();
                            _exclude.clear();
                          }
                          _mode = v;
                          if (v == 'app' && _interval < 1800) _interval = 3600;
                        }),
                        if (_mode == 'app') ...[
                          field('App', Pill(_app?['name'] ?? 'Choose an app', icon: null, onTap: _chooseApp)),
                          if (_app != null) ...[
                            Pill(_steps == null ? 'Show the screen' : 'Show it again', icon: 'pointer', look: _steps == null ? Look.primary : Look.plain, onTap: _show),
                            const SizedBox(height: 8),
                            Text(
                              _steps == null
                                  ? 'The app opens. Go to the screen you want to watch, then tap Save. Blinkless repeats those taps at every check, so stop before anything that books, pays or sends.'
                                  : _steps!.isEmpty
                                  ? 'Watching the first screen of the app.'
                                  : 'Screen saved. It is ${_steps!.length} step${_steps!.length > 1 ? 's' : ''} into the app.',
                              style: ink.body(ink.muted, 13),
                            ),
                            const SizedBox(height: 16),
                          ],
                        ] else
                          text('Page address', _url, 'https://', type: TextInputType.url),
                        text('Name', _name, 'Optional'),
                        choose('Check every', _interval, {
                          for (final e in intervals.entries)
                            if (_mode != 'app' || e.key >= 300) e.key: e.value,
                          if (!intervals.containsKey(_interval)) _interval: '$_interval seconds',
                        }, (v) => _interval = v),
                        if (_mode == 'app')
                          Padding(
                            padding: const EdgeInsets.only(bottom: 16),
                            child: Text(
                              'Each check opens the app on your screen for a few seconds, then goes back. It waits while the phone is locked, or you are typing or on a call.',
                              style: ink.body(ink.muted, 13),
                            ),
                          ),
                        if (_onPhone && _interval < 900)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 16),
                            child: Text(
                              'With the app closed, ${Platform.isIOS ? 'iPhone decides when to check, often much later than this.' : 'this phone checks about every 15 minutes, unless “Stay on” is on in Settings.'}',
                              style: ink.body(ink.muted, 13),
                            ),
                          ),
                        if (_mode == 'page') ...[
                          text('Parts to watch', _include, 'Whole page', lines: 2),
                          Pill('Select on the page', icon: 'pointer', onTap: _pick),
                          const SizedBox(height: 16),
                          text('Parts to ignore', _exclude, 'None', lines: 2),
                          text('Wait after loading (seconds)', _delay, '3', type: TextInputType.number),
                        ],
                        if (_mode == 'app') ...[
                          text('Only lines containing', _include, 'Every line', lines: 2),
                          text('Ignore lines containing', _exclude, 'None', lines: 2),
                          text('Wait after loading (seconds)', _delay, '3', type: TextInputType.number),
                        ],
                        choose('Alert me when', _type, conditions, (v) => _type = v),
                        if (_type != 'any') text('Text or number', _value, ''),
                        text('Tag', _tag, 'Optional'),
                        Toggle('Notify me after every check', 'Even when nothing changed or the check failed', _every, (v) => setState(() => _every = v)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 6, 16, 12),
              child: SizedBox(
                width: double.infinity,
                child: Pill(_saving ? 'Saving' : 'Save monitor', icon: null, look: Look.primary, onTap: _saving ? null : _save),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class Toggle extends StatelessWidget {
  const Toggle(this.title, this.note, this.value, this.onChanged, {super.key});
  final String title;
  final String? note;
  final bool value;
  final void Function(bool)? onChanged;
  @override
  Widget build(BuildContext context) => MergeSemantics(
    child: InkWell(
      onTap: onChanged == null ? null : () => onChanged!(!value),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: Tone.of(context).body()),
                  if (note != null) Text(note!, style: Tone.of(context).body(Tone.of(context).muted, 13)),
                ],
              ),
            ),
            const SizedBox(width: 12),
            Switch(value: value, onChanged: onChanged),
          ],
        ),
      ),
    ),
  );
}
