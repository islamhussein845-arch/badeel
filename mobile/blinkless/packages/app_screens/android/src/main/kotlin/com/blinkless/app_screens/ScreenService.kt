package com.blinkless.app_screens

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.annotation.SuppressLint
import android.app.KeyguardManager
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Path
import android.graphics.Point
import android.graphics.Rect
import android.media.AudioManager
import android.os.Build
import android.os.PowerManager
import android.util.Log
import android.view.Display
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import java.io.ByteArrayOutputStream
import kotlin.coroutines.resume
import kotlin.math.hypot
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.selects.select
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Opens a chosen app, repeats the owner's recorded taps and reads what is on screen.
 * It never looks at an app outside of [record] and [read]. Everything here runs on the main thread, except reading the screen.
 */
class ScreenService : AccessibilityService() {
    companion object {
        @SuppressLint("StaticFieldLeak") // cleared when Android stops the service
        var instance: ScreenService? = null
            private set
    }

    private var busy = false

    override fun onServiceConnected() { instance = this }
    override fun onUnbind(intent: Intent?): Boolean { instance = null; return false }
    override fun onDestroy() { instance = null; super.onDestroy() }
    override fun onAccessibilityEvent(event: AccessibilityEvent?) {}
    override fun onInterrupt() {}

    private suspend fun <T> alone(work: suspend () -> T): T {
        if (busy) throw ScreenProblem("later", "Another app is being checked")
        busy = true
        try { return work() } finally { busy = false }
    }

    // ---- Reading ----

    suspend fun read(app: Intent, name: String, steps: List<Map<String, Any?>>, wait: Int): Map<String, Any?> = alone {
        val target = app.`package` ?: app.component!!.packageName
        val before = front()
        notNow(target, before)?.let { throw ScreenProblem("later", it) }
        val bar = Bar(this)
        try {
            coroutineScope {
                val stopped = CompletableDeferred<Unit>()
                bar.show("Opening $name to check it", listOf("Not now" to { stopped.complete(Unit); Unit }))
                val work = async {
                    if (before != packageName) delay(3000) // time to say "Not now"
                    bar.text("Checking $name")
                    withTimeout(120_000) { visit(app, target, steps, wait, bar) }
                }
                select {
                    work.onAwait { it }
                    stopped.onAwait { work.cancel(); throw ScreenProblem("skipped", "You skipped this check") }
                }
            }
        } finally {
            withContext(NonCancellable) { goBack(before, target) }
            bar.remove()
        }
    }

    private suspend fun visit(app: Intent, target: String, steps: List<Map<String, Any?>>, wait: Int, bar: Bar): Map<String, Any?> {
        launch(app, target)
        for (step in steps) {
            settle(target, 4000)
            when (step["do"]) {
                "back" -> performGlobalAction(GLOBAL_ACTION_BACK)
                "swipe" -> bar.through { swipe(at(step, "x", "y"), at(step, "x2", "y2"), num(step["ms"]).toLong()) }
                else -> tap(target, step, bar)
            }
            delay(400)
        }
        delay(wait * 1000L)
        settle(target, 8000)
        if (front() != target) throw ScreenProblem("failed", "The app closed or another app opened")
        bar.hide(true)
        delay(250)
        val lines = lines(target)
        val image = shot(target)
        bar.hide(false)
        return mapOf("lines" to lines, "image" to image)
    }

    /** Why this is a bad moment to take over the screen, if it is. */
    private fun notNow(target: String, before: String?): String? = when {
        !getSystemService(PowerManager::class.java).isInteractive || getSystemService(KeyguardManager::class.java).isKeyguardLocked -> "Waiting for you to unlock the phone"
        getSystemService(AudioManager::class.java).mode.let { it == AudioManager.MODE_IN_CALL || it == AudioManager.MODE_IN_COMMUNICATION || it == AudioManager.MODE_RINGTONE } -> "Waiting for your call to end"
        before == target -> "Waiting until you leave the app"
        before != packageName && windows.any { it.type == AccessibilityWindowInfo.TYPE_INPUT_METHOD } -> "Waiting until you finish typing"
        else -> null
    }

    private suspend fun launch(app: Intent, target: String) {
        startActivity(app.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)) // always from its first screen, so the taps fit
        withTimeoutOrNull(20_000) { while (front() != target) delay(200) } ?: throw ScreenProblem("failed", "The app did not open")
    }

    private suspend fun goBack(before: String?, target: String) {
        val now = front()
        if (now != null && now != target) return // the owner already moved on
        val home = packageManager.resolveActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0)?.activityInfo?.packageName
        val back = if (before == null || before == home || before == target) null else packageManager.getLaunchIntentForPackage(before)
        if (back == null) performGlobalAction(GLOBAL_ACTION_HOME) else startActivity(back.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        delay(300)
    }

    private fun appWindows(target: String? = null): List<AccessibilityNodeInfo> = windows
        .filter { it.type == AccessibilityWindowInfo.TYPE_APPLICATION }
        .sortedByDescending { it.layer }
        .mapNotNull { it.root }
        .filter { target == null || it.packageName == target }

    private fun front(): String? = appWindows().firstOrNull()?.packageName?.toString()

    private fun AccessibilityNodeInfo.children() = (0 until childCount).asSequence().mapNotNull { getChild(it) }

    /** Every visible part of the app, top window first, in reading order. */
    private fun nodes(target: String): List<AccessibilityNodeInfo> {
        val all = ArrayList<AccessibilityNodeInfo>()
        fun add(n: AccessibilityNodeInfo, depth: Int) {
            if (!n.isVisibleToUser || depth > 80 || all.size >= 4000) return
            all.add(n)
            n.children().forEach { add(it, depth + 1) }
        }
        appWindows(target).forEach { add(it, 0) }
        return all
    }

    private fun words(n: AccessibilityNodeInfo): String? = if (n.isPassword) null else (n.text?.takeIf { it.isNotBlank() } ?: n.contentDescription)?.toString()?.trim()?.ifEmpty { null }

    private suspend fun lines(target: String): List<String> = withContext(Dispatchers.Default) {
        val out = ArrayList<String>()
        for (n in nodes(target)) {
            val w = words(n) ?: continue
            if (w != out.lastOrNull()) out.add(w) // a button and its label often say the same thing
        }
        out
    }

    /** Waits until the screen has stopped changing, or [limit] milliseconds. */
    private suspend fun settle(target: String, limit: Long) {
        withTimeoutOrNull(limit) {
            var last: List<String>? = null
            while (true) {
                val now = lines(target)
                if (now.isNotEmpty() && now == last) break
                last = now
                delay(500)
            }
        }
    }

    // ---- Taps ----

    private fun num(v: Any?) = (v as Number).toDouble()

    private fun screen(): Point = Point().also { @Suppress("DEPRECATION") getSystemService(WindowManager::class.java).defaultDisplay.getRealSize(it) }

    private fun at(step: Map<String, Any?>, x: String, y: String) = screen().let { Point((num(step[x]) * it.x).toInt(), (num(step[y]) * it.y).toInt()) }

    /** What a button says: its own words, or those inside it. Typed text is left out. */
    private fun label(n: AccessibilityNodeInfo): String {
        if (n.isEditable) return ""
        words(n)?.let { return it.take(120) }
        val found = ArrayList<String>()
        fun look(c: AccessibilityNodeInfo, depth: Int) {
            if (found.size >= 4 || depth > 12) return
            for (k in c.children()) {
                if (!k.isVisibleToUser || k.isEditable) continue
                words(k)?.let { found.add(it) } ?: look(k, depth + 1)
            }
        }
        look(n, 0)
        return found.take(4).joinToString(" ").take(120)
    }

    private fun box(n: AccessibilityNodeInfo) = Rect().also { n.getBoundsInScreen(it) }

    private fun same(target: String, id: String, label: String) = nodes(target).filter { (it.viewIdResourceName ?: "") == id && label(it) == label }

    /** Describes what is under a finger well enough to find it again when the layout moves. */
    private suspend fun describe(target: String, p: Point): Map<String, Any?> = withContext(Dispatchers.Default) {
        val under = nodes(target).filter { box(it).contains(p.x, p.y) }
        val smallest = { l: List<AccessibilityNodeInfo> -> l.minByOrNull { val b = box(it); b.width().toLong() * b.height() } }
        val n = smallest(under.filter { it.isClickable }) ?: smallest(under.filter { words(it) != null }) ?: return@withContext emptyMap()
        val id = n.viewIdResourceName ?: ""
        val label = label(n)
        if (id.isEmpty() && label.isEmpty()) return@withContext emptyMap()
        val twins = same(target, id, label)
        mapOf("id" to id, "label" to label, "nth" to twins.indexOfFirst { it == n }.coerceAtLeast(0))
    }

    /** Everything that can show that a tap did something: words, places, ticks and selections. */
    private suspend fun look(target: String): Int = withContext(Dispatchers.Default) {
        nodes(target).map { listOf(words(it), box(it), it.isChecked, it.isSelected, it.isEnabled) }.hashCode()
    }

    /** Taps, and repeats it once if nothing at all happened. Android can drop a tap while an app is still opening. */
    private suspend fun tap(target: String, step: Map<String, Any?>, bar: Bar) {
        repeat(2) { round ->
            val p = place(target, step)
            val before = look(target)
            bar.through { swipe(p, p, num(step["ms"]).toLong()) }
            val changed = withTimeoutOrNull(3000) { while (look(target) == before) delay(250); true }
            if (changed == true || step["id"] == null) return
            Log.i("Blinkless", "Tap ${round + 1} changed nothing")
        }
    }

    /** Where to tap. If the button had a name and it is gone, this fails: a blind tap could press something else. */
    private suspend fun place(target: String, step: Map<String, Any?>): Point {
        val id = step["id"] as String?
        val label = step["label"] as String?
        if (id == null || label == null) return at(step, "x", "y")
        val nth = num(step["nth"]).toInt()
        val found = withTimeoutOrNull(12_000) {
            var hit: AccessibilityNodeInfo? = null
            while (hit == null) {
                hit = withContext(Dispatchers.Default) { same(target, id, label).getOrNull(nth) }
                if (hit == null) delay(500)
            }
            hit
        }
        if (found == null) Log.i("Blinkless", "Missing step. In front: ${front()}. On screen: ${lines(target).size} lines")
        if (found == null) throw ScreenProblem("failed", "Couldn't find ${if (label.isEmpty()) "a button" else "“${label.take(40)}”"} on the way to the screen")
        return box(found).let { Point(it.centerX(), it.centerY()) }
    }

    private suspend fun swipe(from: Point, to: Point, ms: Long) {
        val path = Path().apply { moveTo(from.x.toFloat(), from.y.toFloat()); if (from != to) lineTo(to.x.toFloat(), to.y.toFloat()) }
        val gesture = GestureDescription.Builder().addStroke(GestureDescription.StrokeDescription(path, 0, ms)).build()
        val done = suspendCancellableCoroutine { c ->
            val sent = dispatchGesture(gesture, object : GestureResultCallback() {
                override fun onCompleted(g: GestureDescription?) { if (c.isActive) c.resume(true) }
                override fun onCancelled(g: GestureDescription?) { if (c.isActive) c.resume(false) }
            }, null)
            if (!sent && c.isActive) c.resume(false)
        }
        if (!done) throw ScreenProblem("later", "The screen was touched during the check")
    }

    // ---- Recording ----

    /** The owner walks to the screen. A clear layer catches each touch, notes it, then passes it on exactly as a later check will. */
    suspend fun record(app: Intent): List<Map<String, Any?>>? = alone {
        val target = app.`package` ?: app.component!!.packageName
        val bar = Bar(this)
        try {
            coroutineScope {
                val steps = ArrayList<Map<String, Any?>>()
                val done = CompletableDeferred<Boolean>()
                var passing: Job? = null
                val hint = "Go to the screen to watch, then tap Save"
                fun pass(work: suspend () -> Unit) {
                    if (passing?.isActive == true) return
                    passing = launch {
                        bar.text("Passing it on")
                        try { work() } catch (_: ScreenProblem) {} finally { bar.text(hint) }
                    }
                }
                bar.show("Opening the app", listOf(
                    "Back" to { pass { steps.add(mapOf("do" to "back")); performGlobalAction(GLOBAL_ACTION_BACK); delay(400) } },
                    "Move" to { bar.move() },
                    "Cancel" to { done.complete(false); Unit },
                    "Save" to { if (passing?.isActive != true) done.complete(true); Unit },
                ))
                launch(app, target)
                bar.text(hint)
                bar.catchTouches { from, to, ms ->
                    pass {
                        val size = screen()
                        val slop = 12 * resources.displayMetrics.density
                        val tap = hypot((to.x - from.x).toDouble(), (to.y - from.y).toDouble()) < slop
                        val step = HashMap<String, Any?>()
                        step["x"] = from.x.toDouble() / size.x
                        step["y"] = from.y.toDouble() / size.y
                        if (tap) {
                            step["do"] = "tap"
                            step["ms"] = if (ms > 500) 700 else 60
                            step.putAll(describe(target, from))
                        } else {
                            step["do"] = "swipe"
                            step["x2"] = to.x.toDouble() / size.x
                            step["y2"] = to.y.toDouble() / size.y
                            step["ms"] = ms.coerceIn(500, 1500).toInt() // slow, so it lands in the same place every time
                        }
                        bar.through { swipe(from, if (tap) from else to, (step["ms"] as Int).toLong()) }
                        steps.add(step)
                        delay(300)
                    }
                }
                val save = withTimeout(600_000) { done.await() }
                passing?.cancel()
                if (save) steps else null
            }
        } finally {
            bar.remove()
            withContext(NonCancellable) { goBack(packageName, target) }
        }
    }

    // ---- Picture ----

    /** The app's part of the screen, without the status bar. Null on old phones, or when the app forbids screenshots. */
    private suspend fun shot(target: String): ByteArray? {
        if (Build.VERSION.SDK_INT < 30) return null
        val taken = suspendCancellableCoroutine<ScreenshotResult?> { c ->
            takeScreenshot(Display.DEFAULT_DISPLAY, mainExecutor, object : TakeScreenshotCallback {
                override fun onSuccess(result: ScreenshotResult) { if (c.isActive) c.resume(result) else result.hardwareBuffer.close() }
                override fun onFailure(code: Int) { if (c.isActive) c.resume(null) }
            })
        } ?: return null
        val area = Rect()
        appWindows(target).forEach { area.union(box(it)) }
        return withContext(Dispatchers.Default) {
            val full = taken.hardwareBuffer.use { b -> Bitmap.wrapHardwareBuffer(b, taken.colorSpace)?.copy(Bitmap.Config.ARGB_8888, false) } ?: return@withContext null
            val id = resources.getIdentifier("status_bar_height", "dimen", "android")
            area.top = maxOf(area.top, if (id > 0) resources.getDimensionPixelSize(id) else 0)
            if (!area.intersect(0, 0, full.width, full.height)) return@withContext null
            val cut = Bitmap.createBitmap(full, area.left, area.top, area.width(), area.height())
            val small = if (cut.width > 720) Bitmap.createScaledBitmap(cut, 720, cut.height * 720 / cut.width, true) else cut
            ByteArrayOutputStream().also { small.compress(Bitmap.CompressFormat.JPEG, 75, it) }.toByteArray()
        }
    }
}
