package com.novuchuu.fuwaplan

import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.webkit.JavascriptInterface

/**
 * The other Fuwa apps on this phone. "Focus on this" opens Fuwa Focus with the task's name
 * (fuwa-focus://start?task=…). Only the Fuwa apps listed in the manifest's <queries> can be seen or opened.
 */
class AppLinks(private val activity: Activity) {
  private val allowed = setOf("app.fuwafocus", "app.fuwanote")

  /** Percent-encoding for one query value, the same set encodeURIComponent leaves alone. */
  private fun enc(raw: String): String {
    val ok = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.!~*'()"
    val out = StringBuilder()
    for (c in raw) {
      if (ok.indexOf(c) >= 0) out.append(c)
      else c.toString().toByteArray(Charsets.UTF_8).forEach { b -> out.append("%").append("%02X".format(b.toInt() and 0xFF)) }
    }
    return out.toString()
  }

  /** Open Fuwa Focus on this task. False when Focus is not installed. Stays on this device. */
  @JavascriptInterface
  fun openFocus(task: String): Boolean {
    val name = task.take(120)
    if (name.isEmpty()) return false
    val intent = Intent(Intent.ACTION_VIEW, android.net.Uri.parse("fuwa-focus://start?task=${enc(name)}")).setPackage("app.fuwafocus")
    if (intent.resolveActivity(activity.packageManager) == null) return false
    return try {
      activity.runOnUiThread { activity.startActivity(intent) }
      true
    } catch (_: Exception) {
      false
    }
  }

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
