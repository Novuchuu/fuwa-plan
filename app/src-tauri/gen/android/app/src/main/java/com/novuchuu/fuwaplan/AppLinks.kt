package com.novuchuu.fuwaplan

import android.app.Activity
import android.content.pm.PackageManager
import android.webkit.JavascriptInterface

/**
 * The other Fuwa apps on this phone: whether one is installed, and opening it ("Focus on this in Fuwa Focus").
 * Only the Fuwa apps listed in the manifest's <queries> can be seen or opened.
 */
class AppLinks(private val activity: Activity) {
  private val allowed = setOf("app.fuwafocus", "app.fuwanote")

  @JavascriptInterface
  fun installed(pkg: String): Boolean {
    if (pkg !in allowed) return false
    return try {
      activity.packageManager.getPackageInfo(pkg, 0)
      true
    } catch (_: PackageManager.NameNotFoundException) {
      false
    }
  }

  @JavascriptInterface
  fun open(pkg: String): Boolean {
    if (pkg !in allowed) return false
    val intent = activity.packageManager.getLaunchIntentForPackage(pkg) ?: return false
    activity.runOnUiThread { activity.startActivity(intent) }
    return true
  }
}
