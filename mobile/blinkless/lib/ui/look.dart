import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

/// Colours, type and small parts shared by every screen. Values match the desktop app's app.css.
class Tone {
  const Tone._(this.dark);
  final bool dark;
  static Tone of(BuildContext c) => Theme.of(c).brightness == Brightness.dark ? const Tone._(true) : const Tone._(false);

  Color _c(int light, int night) => Color(0xff000000 | (dark ? night : light));
  Color get bg => _c(0xf2f2f2, 0x000000);
  Color get tile => _c(0xffffff, 0x141414);
  Color get raise => _c(0xe6e6e6, 0x1f1f1f);
  Color get line => _c(0xd4d4d4, 0x2e2e2e);
  Color get edge => _c(0x808080, 0x6b6b6b);
  Color get text => _c(0x000000, 0xffffff);
  Color get soft => _c(0x3d3d3d, 0xc4c4c4);
  Color get muted => _c(0x666666, 0x949494);
  Color get off => _c(0xcfcfcf, 0x333333);
  Color get red => _c(0xd01622, 0xf0323c);

  TextStyle title(double size) => TextStyle(fontFamily: 'title', fontSize: size, height: 1.2, color: text, fontVariations: const [FontVariation('wght', 500)], wordSpacing: size * .08);
  TextStyle dot(double size) => TextStyle(fontFamily: 'dot', fontSize: size, height: 1, color: text, fontVariations: const [FontVariation('wght', 900), FontVariation('ROND', 100)]);
  TextStyle body([Color? color, double size = 15]) => TextStyle(fontFamily: 'sans', fontSize: size, height: 1.45, color: color ?? text);
  TextStyle strong([double size = 15]) => body(null, size).copyWith(fontVariations: const [FontVariation('wght', 500)], fontWeight: FontWeight.w500);
  TextStyle mono([Color? color, double size = 13]) => TextStyle(fontFamily: 'mono', fontSize: size, height: 1.6, color: color ?? soft);
  TextStyle label([Color? color]) => TextStyle(fontFamily: 'mono', fontSize: 11, height: 1.5, letterSpacing: .7, color: color ?? muted, fontWeight: FontWeight.w500);
}

/// The owner's own fonts when they were built in, otherwise the free ones.
Future<void> loadFonts() async {
  Future<ByteData?> file(String path) async {
    try {
      return await rootBundle.load(path);
    } catch (_) {
      return null;
    }
  }

  for (final role in ['dot', 'title', 'sans', 'mono']) {
    final own = [
      for (final n in ['', '1']) await file('assets/personal/$role$n.ttf'),
    ].nonNulls.toList();
    final loader = FontLoader(role);
    for (final f in own.isNotEmpty ? own : [(await file('assets/fonts/${role == 'title' ? 'sans' : role}.ttf'))!]) {
      loader.addFont(Future.value(f));
    }
    await loader.load();
  }
}

ThemeData theme(Brightness b) {
  final ink = Tone._(b == Brightness.dark);
  OutlineInputBorder border(Color c) => OutlineInputBorder(
    borderRadius: BorderRadius.circular(14),
    borderSide: BorderSide(color: c),
  );
  return ThemeData(
    brightness: b,
    fontFamily: 'sans',
    scaffoldBackgroundColor: ink.bg,
    canvasColor: ink.raise,
    splashFactory: NoSplash.splashFactory,
    colorScheme: ColorScheme.fromSeed(seedColor: ink.text, brightness: b).copyWith(primary: ink.text, onPrimary: ink.bg, surface: ink.tile, onSurface: ink.text, error: ink.red),
    textSelectionTheme: TextSelectionThemeData(cursorColor: ink.red, selectionHandleColor: ink.red, selectionColor: ink.red.withValues(alpha: .3)),
    inputDecorationTheme: InputDecorationThemeData(
      filled: true,
      fillColor: ink.bg,
      hintStyle: ink.body(ink.muted),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13), //
      border: border(ink.line),
      enabledBorder: border(ink.line),
      focusedBorder: border(ink.text),
      errorBorder: border(ink.red),
      focusedErrorBorder: border(ink.red),
    ),
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? ink.bg : ink.muted),
      trackColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? ink.text : ink.bg),
      trackOutlineColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? ink.text : ink.edge),
    ),
  );
}

class Tile extends StatelessWidget {
  const Tile({super.key, required this.child, this.padding = const EdgeInsets.all(18), this.onTap, this.color, this.radius = 24});
  final Widget child;
  final EdgeInsets padding;
  final VoidCallback? onTap;
  final Color? color;
  final double radius;
  @override
  Widget build(BuildContext context) => Material(
    color: color ?? Tone.of(context).tile,
    borderRadius: BorderRadius.circular(radius),
    clipBehavior: Clip.antiAlias,
    child: InkWell(
      onTap: onTap,
      child: Padding(padding: padding, child: child),
    ),
  );
}

class Label extends StatelessWidget {
  const Label(this.text, {super.key, this.color});
  final String text;
  final Color? color;
  @override
  Widget build(BuildContext context) => Text(text.toUpperCase(), semanticsLabel: text, style: Tone.of(context).label(color), maxLines: 1, overflow: TextOverflow.ellipsis);
}

enum Look { plain, primary, danger }

class Pill extends StatelessWidget {
  const Pill(this.text, {super.key, required this.icon, required this.onTap, this.look = Look.plain});
  final String text;
  final String? icon;
  final VoidCallback? onTap;
  final Look look;
  @override
  Widget build(BuildContext context) {
    final ink = Tone.of(context),
        color = look == Look.primary
            ? ink.bg
            : look == Look.danger
            ? ink.red
            : ink.text;
    return Semantics(
      button: true,
      enabled: onTap != null,
      child: Opacity(
        opacity: onTap == null ? .5 : 1,
        child: Material(
          color: look == Look.primary
              ? ink.text
              : look == Look.danger
              ? Colors.transparent
              : ink.raise,
          shape: StadiumBorder(side: look == Look.danger ? BorderSide(color: ink.line) : BorderSide.none),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 46),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 18),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    if (icon != null) ...[Glyph(icon!, color: color), const SizedBox(width: 8)],
                    Flexible(
                      child: Text(
                        text,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: ink.strong(14).copyWith(color: color),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class RoundButton extends StatelessWidget {
  const RoundButton(this.icon, this.tip, this.onTap, {super.key});
  final String icon, tip;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => IconButton(
    tooltip: tip,
    onPressed: onTap,
    icon: Glyph(icon, color: Tone.of(context).text),
    style: IconButton.styleFrom(backgroundColor: Tone.of(context).tile, minimumSize: const Size(46, 46)),
  );
}

/// Same two-layer icons as the desktop app: a translucent shape behind a thin line.
class Glyph extends StatelessWidget {
  const Glyph(this.name, {super.key, required this.color, this.size = 19});
  final String name;
  final Color color;
  final double size;
  @override
  Widget build(BuildContext context) => CustomPaint(size: Size.square(size), painter: _GlyphPainter(name, color));
}

class _GlyphPainter extends CustomPainter {
  _GlyphPainter(this.name, this.color);
  final String name;
  final Color color;

  static final _shapes = <String, (Path Function(), Path Function())>{
    'plus': (() => _circle(8, 8, 6.5), () => _line([8, 5, 8, 11])..addPath(_line([5, 8, 11, 8]), Offset.zero)),
    'refresh': (
      () => _circle(8, 8, 3.4),
      () => Path()
        ..addArc(Rect.fromCircle(center: const Offset(8, 8), radius: 5.5), 0, 5.4)
        ..addPath(_line([12, 1.5, 12, 4.2, 9.3, 4.2]), Offset.zero),
    ),
    'pause': (() => _box(3.5, 3, 3.5, 10)..addPath(_box(9, 3, 3.5, 10), Offset.zero), () => _line([5.2, 3, 5.2, 13])..addPath(_line([10.8, 3, 10.8, 13]), Offset.zero)),
    'play': (() => _line([6, 2, 14.5, 8, 6, 14])..close(), () => _line([3.5, 2.8, 11, 8, 3.5, 13.2])..close()),
    'sliders': (
      () => _circle(10.5, 4.8, 3)..addPath(_circle(5.5, 11.2, 3), Offset.zero),
      () => _line([2, 4.8, 7.5, 4.8])
        ..addPath(_line([13.5, 4.8, 14, 4.8]), Offset.zero)
        ..addPath(_line([2, 11.2, 2.5, 11.2]), Offset.zero)
        ..addPath(_line([8.5, 11.2, 14, 11.2]), Offset.zero),
    ),
    'edit': (() => _box(2, 9.5, 12, 4.5), () => _line([3, 11.5, 3.6, 8.8, 10.4, 2, 12.5, 4.1, 5.7, 10.9])..close()),
    'copy': (() => _box(2, 2, 8.5, 8.5), () => _box(5.5, 5.5, 8.5, 8.5)),
    'trash': (
      () => _line([4, 5, 12, 5, 11.3, 14, 4.7, 14])..close(),
      () => _line([2.5, 4.5, 13.5, 4.5])
        ..addPath(_line([6, 4.5, 6, 2.3, 10, 2.3, 10, 4.5]), Offset.zero)
        ..addPath(_line([6.6, 7.3, 6.6, 11.3]), Offset.zero)
        ..addPath(_line([9.4, 7.3, 9.4, 11.3]), Offset.zero),
    ),
    'open': (() => _box(2, 5, 9, 9), () => _line([9, 2, 14, 2, 14, 7])..addPath(_line([14, 2, 7, 9]), Offset.zero)),
    'pointer': (() => _box(7, 2, 7, 7), () => _line([2.5, 2.5, 6.7, 13.3, 8.4, 8.7, 13.1, 7])..close()),
    'clear': (
      () => _box(8, 8, 6.5, 6.5),
      () => _line([2, 3.5, 13, 3.5])
        ..addPath(_line([2, 7, 8, 7]), Offset.zero)
        ..addPath(_line([2, 10.5, 5.5, 10.5]), Offset.zero)
        ..addPath(_line([9.7, 9.7, 12.8, 12.8]), Offset.zero)
        ..addPath(_line([12.8, 9.7, 9.7, 12.8]), Offset.zero),
    ),
    'back': (() => _circle(9, 8, 4), () => _line([9.5, 3, 4.5, 8, 9.5, 13])),
    'down': (() => Path(), () => _line([4, 6, 8, 10, 12, 6])),
    'close': (() => _circle(8, 8, 5), () => _line([4, 4, 12, 12])..addPath(_line([12, 4, 4, 12]), Offset.zero)),
    'scan': (
      () => _box(5, 5, 6, 6),
      () => _line([2, 5, 2, 2, 5, 2])
        ..addPath(_line([11, 2, 14, 2, 14, 5]), Offset.zero)
        ..addPath(_line([14, 11, 14, 14, 11, 14]), Offset.zero)
        ..addPath(_line([5, 14, 2, 14, 2, 11]), Offset.zero),
    ),
  };
  static Path _circle(double x, double y, double r) => Path()..addOval(Rect.fromCircle(center: Offset(x, y), radius: r));
  static Path _box(double x, double y, double w, double h) => Path()..addRect(Rect.fromLTWH(x, y, w, h));
  static Path _line(List<double> p) {
    final path = Path()..moveTo(p[0], p[1]);
    for (var i = 2; i < p.length; i += 2) {
      path.lineTo(p[i], p[i + 1]);
    }
    return path;
  }

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 16);
    final (glass, line) = _shapes[name]!;
    canvas.drawPath(glass(), Paint()..color = color.withValues(alpha: .26));
    canvas.drawPath(
      line(),
      Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.25
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );
  }

  @override
  bool shouldRepaint(_GlyphPainter old) => old.name != name || old.color != color;
}

class Wordmark extends StatelessWidget {
  const Wordmark({super.key, this.height = 40});
  final double height;
  @override
  Widget build(BuildContext context) => Image.asset('assets/brand/wordmark-${Tone.of(context).dark ? 'white' : 'black'}.png', height: height, semanticLabel: 'Blinkless');
}

/// The mascot, drawn as live dots.
class Owl extends StatefulWidget {
  const Owl(this.mood, {super.key, this.size = 150});
  final String mood;
  final double size;

  static final _moods = <String, _Mood>{};
  static Future<void> load() async {
    final all = jsonDecode(await rootBundle.loadString('assets/owls.json')) as Map<String, dynamic>;
    all.forEach((name, v) => _moods[name] = _Mood.parse(v));
  }

  @override
  State<Owl> createState() => _OwlState();
}

class _Mood {
  _Mood(this.still, this.frames);
  final int still;
  final List<(int, List<(double, double, bool)>)> frames; // milliseconds, dots (x, y, red)
  int get length => frames.fold(0, (n, f) => n + f.$1);

  factory _Mood.parse(List v) => _Mood(v[0], [
    for (final f in v[1] as List)
      (
        f[0] as int,
        [
          for (final (red, rows) in [(false, f[1]), (true, f[2])])
            for (final (y, row) in (rows as String).split('.').indexed)
              for (var x = 0; x < 31; x++)
                if (int.parse(row, radix: 16) >> (30 - x) & 1 == 1) (x - 1.5, y + .5, red),
        ],
      ),
  ]);
}

class _OwlState extends State<Owl> with SingleTickerProviderStateMixin {
  late final _clock = AnimationController(vsync: this, duration: const Duration(hours: 1));
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    MediaQuery.disableAnimationsOf(context) ? _clock.stop() : _clock.repeat();
  }

  @override
  void didUpdateWidget(Owl old) {
    super.didUpdateWidget(old);
    if (old.mood != widget.mood && _clock.isAnimating) {
      _clock
        ..reset()
        ..repeat();
    }
  }

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final mood = Owl._moods[widget.mood] ?? Owl._moods['idle'];
    if (mood == null) return SizedBox.square(dimension: widget.size);
    return AnimatedBuilder(
      animation: _clock,
      builder: (context, _) {
        var i = mood.still;
        if (_clock.isAnimating) {
          var t = _clock.lastElapsedDuration!.inMilliseconds % mood.length;
          for (i = 0; t >= mood.frames[i].$1; i++) {
            t -= mood.frames[i].$1;
          }
        }
        return CustomPaint(size: Size.square(widget.size), painter: _OwlPainter(mood.frames[i].$2, Tone.of(context)));
      },
    );
  }
}

class _OwlPainter extends CustomPainter {
  _OwlPainter(this.dots, this.ink);
  final List<(double, double, bool)> dots;
  final Tone ink;
  @override
  void paint(Canvas canvas, Size size) {
    final p = size.width / 27, plain = Paint()..color = ink.text, red = Paint()..color = ink.red;
    for (final (x, y, isRed) in dots) {
      canvas.drawCircle(Offset(x * p, y * p), p * .42, isRed ? red : plain);
    }
  }

  @override
  bool shouldRepaint(_OwlPainter old) => !identical(old.dots, dots) || old.ink != ink;
}

Future<bool> confirm(BuildContext context, String text, String action, {String mood = 'thinking'}) async =>
    await showDialog<bool>(
      context: context,
      builder: (c) => Dialog(
        backgroundColor: Tone.of(c).tile,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28)),
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Owl(mood, size: 92),
              const SizedBox(height: 14),
              Text(text, style: Tone.of(c).title(21)),
              const SizedBox(height: 22),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  Pill('Cancel', icon: null, onTap: () => Navigator.pop(c, false)),
                  Pill(action, icon: null, look: action == 'Delete' ? Look.danger : Look.primary, onTap: () => Navigator.pop(c, true)),
                ],
              ),
            ],
          ),
        ),
      ),
    ) ??
    false;

void say(BuildContext context, String text) {
  final ink = Tone.of(context);
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        content: Text(text, style: ink.body(ink.bg)),
        backgroundColor: ink.text,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      ),
    );
}

/// Runs something that may fail and shows why if it does.
Future<bool> attempt(BuildContext context, Future<void> Function() run) async {
  try {
    await run();
    return true;
  } on FormatException catch (e) {
    if (context.mounted) say(context, e.message);
  } catch (e) {
    if (context.mounted) say(context, '$e');
  }
  return false;
}
