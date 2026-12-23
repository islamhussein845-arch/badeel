package com.blinkless.app_screens

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.Drawable
import android.net.Uri
import android.provider.Settings
import android.view.View
import com.pichillilorenzo.flutter_inappwebview_android.InAppWebViewFlutterPlugin
import io.flutter.embedding.engine.plugins.FlutterPlugin
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.io.ByteArrayOutputStream
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** [code]: "later" (locked or busy, not a failure), "skipped", "off" (no permission) or "failed". */
class ScreenProblem(val code: String, message: String) : Exception(message)

class AppScreensPlugin : FlutterPlugin, MethodChannel.MethodCallHandler {
    private lateinit var context: Context
    private lateinit var channel: MethodChannel
    private lateinit var scope: CoroutineScope
    private lateinit var binding: FlutterPlugin.FlutterPluginBinding

    override fun onAttachedToEngine(binding: FlutterPlugin.FlutterPluginBinding) {
        this.binding = binding
        context = binding.applicationContext
        scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
        channel = MethodChannel(binding.binaryMessenger, "blinkless/app_screens").also { it.setMethodCallHandler(this) }
    }

    override fun onDetachedFromEngine(binding: FlutterPlugin.FlutterPluginBinding) {
        channel.setMethodCallHandler(null)
        scope.cancel()
    }

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        scope.launch {
            try {
                when (call.method) {
                    "accessOn" -> result.success(accessOn())
                    "openAccessSettings" -> result.success(start(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)))
                    "openAppInfo" -> result.success(start(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null))))
                    "open" -> result.success(start(launchIntent(call.argument<String>("package")!!)))
                    "sizeHiddenPages" -> { sizeHiddenPages(); result.success(null) }
                    "apps" -> result.success(withContext(Dispatchers.Default) { apps() })
                    "record" -> result.success(service().record(launchIntent(call.argument<String>("package")!!)))
                    "read" -> result.success(
                        service().read(launchIntent(call.argument<String>("package")!!), call.argument<String>("name")!!, call.argument<List<Map<String, Any?>>>("steps")!!, call.argument<Int>("delay")!!)
                    )
                    else -> result.notImplemented()
                }
            } catch (e: ScreenProblem) {
                result.error(e.code, e.message, null)
            } catch (e: TimeoutCancellationException) {
                result.error("failed", "The app took too long", null)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                result.error("failed", e.message ?: e.javaClass.simpleName, null)
            }
        }
    }

    private fun start(intent: Intent): Boolean {
        context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        return true
    }

    private fun launchIntent(app: String): Intent = context.packageManager.getLaunchIntentForPackage(app) ?: throw ScreenProblem("failed", "The app is not installed any more")

    private fun accessOn(): Boolean {
        val on = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: return false
        val own = ComponentName(context, ScreenService::class.java)
        return on.split(':').any { ComponentName.unflattenFromString(it) == own }
    }

    /** After a restart or an update, Android needs a moment to connect the service. */
    private suspend fun service(): ScreenService {
        if (!accessOn()) throw ScreenProblem("off", "Blinkless is off in Android's Accessibility settings")
        repeat(20) { ScreenService.instance?.let { s -> return s } ?: delay(250) }
        throw ScreenProblem("off", "Android has not started Blinkless's Accessibility service. Turn it off and on again")
    }

    /** With no window open, the web view plugin leaves its hidden pages at 0 by 0, so they lay out wrongly and can't be pictured. */
    private fun sizeHiddenPages() {
        @Suppress("DEPRECATION")
        val web = binding.flutterEngine.plugins.get(InAppWebViewFlutterPlugin::class.java) as? InAppWebViewFlutterPlugin ?: return
        for (page in web.headlessInAppWebViewManager?.webViews?.values ?: return) {
            val view = page?.flutterWebView?.view ?: continue
            val size = view.layoutParams ?: continue
            if (view.parent != null || size.width <= 0 || size.height <= 0) continue
            view.measure(View.MeasureSpec.makeMeasureSpec(size.width, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(size.height, View.MeasureSpec.EXACTLY))
            view.layout(0, 0, size.width, size.height)
        }
    }

    private fun apps(): List<Map<String, Any?>> {
        val pm = context.packageManager
        return pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
            .filter { it.activityInfo.packageName != context.packageName }
            .distinctBy { it.activityInfo.packageName }
            .map { mapOf("package" to it.activityInfo.packageName, "name" to it.loadLabel(pm).toString(), "icon" to png(it.loadIcon(pm))) }
            .sortedBy { (it["name"] as String).lowercase() }
    }

    private fun png(icon: Drawable): ByteArray {
        val bitmap = Bitmap.createBitmap(96, 96, Bitmap.Config.ARGB_8888)
        icon.setBounds(0, 0, 96, 96)
        icon.draw(Canvas(bitmap))
        return ByteArrayOutputStream().also { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray()
    }
}
