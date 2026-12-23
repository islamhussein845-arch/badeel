package com.blinkless.app_screens

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Point
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import kotlinx.coroutines.delay

/** The small black bar shown over other apps, so it is always clear when Blinkless is in control. */
class Bar(private val context: Context) {
    private val windows = context.getSystemService(WindowManager::class.java)
    private val dp = context.resources.displayMetrics.density
    private var bar: LinearLayout? = null
    private var title: TextView? = null
    private var layer: View? = null
    private val barAt = params(WindowManager.LayoutParams.WRAP_CONTENT).apply { gravity = Gravity.TOP; y = px(40) }
    private val layerAt = params(WindowManager.LayoutParams.MATCH_PARENT)

    private fun px(n: Int) = (n * dp).toInt()

    private fun params(height: Int) = WindowManager.LayoutParams(
        WindowManager.LayoutParams.MATCH_PARENT, height, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
        PixelFormat.TRANSLUCENT,
    )

    fun show(text: String, buttons: List<Pair<String, () -> Unit>>) {
        val words = TextView(context).apply { this.text = text; textSize = 15f; setTextColor(Color.WHITE); setPadding(px(6), 0, px(6), px(10)) }
        val row = LinearLayout(context)
        buttons.forEachIndexed { i, (name, run) ->
            val main = i == buttons.lastIndex
            row.addView(TextView(context).apply {
                this.text = name
                textSize = 14f
                gravity = Gravity.CENTER
                isClickable = true
                minHeight = px(46)
                setTextColor(if (main) Color.BLACK else Color.WHITE)
                background = round(if (main) Color.WHITE else 0xff2e2e2e.toInt(), 23)
                setOnClickListener { run() }
            }, LinearLayout.LayoutParams(0, px(46), 1f).apply { if (i > 0) marginStart = px(6) })
        }
        val outer = LinearLayout(context).apply { setPadding(px(10), 0, px(10), 0) }
        outer.addView(LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            background = round(0xff141414.toInt(), 24).apply { setStroke(px(1), 0xff6b6b6b.toInt()) }
            setPadding(px(12), px(12), px(12), px(12))
            addView(words)
            addView(row)
        }, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))
        title = words
        bar = outer
        windows.addView(outer, barAt)
    }

    private fun round(color: Int, radius: Int) = GradientDrawable().apply { setColor(color); cornerRadius = radius * dp }

    fun text(t: String) { title?.text = t }

    /** To the other end of the screen, when the bar covers something you need. */
    fun move() {
        val b = bar ?: return
        barAt.gravity = if (barAt.gravity == Gravity.TOP) Gravity.BOTTOM else Gravity.TOP
        windows.updateViewLayout(b, barAt)
    }

    fun hide(hidden: Boolean) { bar?.visibility = if (hidden) View.INVISIBLE else View.VISIBLE }

    /** Covers the app with a clear layer and reports each touch: from, to, milliseconds. */
    @SuppressLint("ClickableViewAccessibility")
    fun catchTouches(onTouch: (Point, Point, Long) -> Unit) {
        var from = Point()
        val v = View(context)
        v.setOnTouchListener { _, e ->
            val p = Point(e.rawX.toInt(), e.rawY.toInt())
            if (e.actionMasked == MotionEvent.ACTION_DOWN) from = p
            if (e.actionMasked == MotionEvent.ACTION_UP) onTouch(from, p, e.eventTime - e.downTime)
            true
        }
        layer = v
        windows.addView(v, layerAt)
        bar?.let { windows.removeView(it); windows.addView(it, barAt) } // keep the bar on top
    }

    /** Lets our own taps reach the app underneath while [work] runs. */
    suspend fun through(work: suspend () -> Unit) {
        touchable(false)
        try {
            delay(120)
            work()
            delay(60)
        } finally {
            touchable(true)
        }
    }

    private fun touchable(on: Boolean) {
        for ((v, p) in listOf(bar to barAt, layer to layerAt)) {
            if (v == null) continue
            val flag = WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
            p.flags = if (on) p.flags and flag.inv() else p.flags or flag
            windows.updateViewLayout(v, p)
        }
    }

    fun remove() {
        listOfNotNull(bar, layer).forEach { runCatching { windows.removeView(it) } }
        bar = null
        layer = null
    }
}
