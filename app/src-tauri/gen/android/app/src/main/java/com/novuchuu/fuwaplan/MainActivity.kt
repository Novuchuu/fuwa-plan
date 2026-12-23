package com.novuchuu.fuwaplan

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.wifi.WifiManager
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import app.fuwa.core.AwayPicker
import app.fuwa.core.LocalNetworkPermission
import app.fuwa.core.BackgroundSync
import app.fuwa.core.padForSystemBars

class MainActivity : TauriActivity() {
  private val localNetwork = LocalNetworkPermission(this)

  companion object {
    /** Called from Rust when Settings turns background sync on or off. No notification. */
    @JvmStatic
    fun setBackgroundSync(context: Context, on: Boolean) {
      BackgroundSync.setEnabled(context, on)
    }
  }
  // Sync: many phones drop broadcasts on the Wi-Fi unless an app asks for them. While the app is open it does,
  // so other devices can find this phone (phone-to-phone sync); let go as soon as it's in the background.
  private var wifiLock: WifiManager.MulticastLock? = null
  private var page: WebView? = null
  private var awayPicker: AwayPicker? = null

  override fun onResume() {
    super.onResume()
    try {
      val lock = wifiLock ?: (applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager)
        .createMulticastLock("fuwa-plan-sync").also { it.setReferenceCounted(false); wifiLock = it }
      lock.acquire()
    } catch (_: Exception) {
      // No Wi-Fi here: sync just won't find anything.
    }
    // The alarm is inexact and does not survive a restart, so put it back while the switch is on.
    if (BackgroundSync.enabled(this)) BackgroundSync.schedule(this)
    dispatchBackgroundDue()
  }

  private fun dispatchBackgroundDue() {
    if (!BackgroundSync.due(this)) return
    page?.evaluateJavascript("window.dispatchEvent(new Event('fuwa-background-due'))", null)
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    // Keep the opening screen up until the app's first picture is ready (Launch.kt).
    Launch.starting()
    super.onCreate(savedInstanceState)
    // Clear of the status bar, the gesture bar and the keyboard. The page colour stays this app's.
    padForSystemBars()
    awayPicker = AwayPicker(this as AppCompatActivity)
    Launch.hold(this)
    // Opened from another device's pairing QR code (PairLinks.kt), or from a calendar file / "Add to calendar" (CalendarIn.kt).
    PairLinks.take(intent)
    CalendarIn.take(this, intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    PairLinks.take(intent)
    CalendarIn.take(this, intent)
  }

  override fun onPause() {
    super.onPause()
    try { wifiLock?.release() } catch (_: Exception) {}
    // The page has just written today's summary (widgets.ts): redraw the home-screen widgets.
    try { PlanWidgets.refreshAll(this) } catch (_: Exception) {}
  }

  // Let the page save files (FileBridge.kt), pair from a scanned code (PairLinks.kt), install an update from the
  // PC (UpdateInstaller.kt), open the other Fuwa apps (AppLinks.kt) and say when its first picture is ready (Launch.kt). The web view only loads the
  // app's own pages.
  @SuppressLint("JavascriptInterface")
  override fun onWebViewCreate(webView: WebView) {
    page = webView
    super.onWebViewCreate(webView)
    localNetwork.attach(webView)
    webView.addJavascriptInterface(FileBridge(this), "FuwaFiles")
    webView.addJavascriptInterface(PairLinks.Bridge(this), "FuwaPair")
    webView.addJavascriptInterface(UpdateInstaller.Bridge(this), "FuwaUpdate")
    webView.addJavascriptInterface(Launch.Bridge(this), "FuwaLaunch")
    webView.addJavascriptInterface(AppLinks(this), "FuwaApps")
    webView.addJavascriptInterface(CalendarIn.Bridge(), "FuwaCalendar")
    webView.addJavascriptInterface(ExactAlarm.Bridge(this), "FuwaExactAlarm")
    webView.addJavascriptInterface(BackgroundBridge(this), "FuwaBackground")
    awayPicker?.let { webView.addJavascriptInterface(it.js, "FuwaAway") }
    dispatchBackgroundDue()
  }

  private class BackgroundBridge(context: Context) {
    private val ctx = context.applicationContext

    @JavascriptInterface
    fun due(): Boolean = BackgroundSync.due(ctx)

    @JavascriptInterface
    fun takeDue(): Boolean {
      if (!BackgroundSync.due(ctx)) return false
      BackgroundSync.clearDue(ctx)
      return true
    }
  }
}
