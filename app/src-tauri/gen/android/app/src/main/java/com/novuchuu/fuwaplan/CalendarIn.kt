package com.novuchuu.fuwaplan

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.webkit.JavascriptInterface
import org.json.JSONObject
import java.util.Calendar
import java.util.TimeZone

/**
 * A calendar the person opened, or an "Add to calendar" intent another app sent.
 * The file is read here. A webcal link is only the address: the page downloads it once if they ask.
 * This does not read the phone's calendar. It only uses what the sending app put on the intent.
 */
object CalendarIn {
  private const val MAX_BYTES = 2_000_000

  @Volatile private var pending: String? = null

  fun take(activity: Activity, intent: Intent?) {
    if (intent == null) return
    val action = intent.action ?: return
    if (action == Intent.ACTION_MAIN) return
    val data = intent.data
    val scheme = data?.scheme?.lowercase()
    if (scheme == "fuwaplan") return
    if (scheme == "webcal" || scheme == "webcals") {
      val url = intent.dataString ?: return
      pending = if (url.length > 2000) error("That link isn't a calendar.") else json("webcal", "url", url)
      clear(intent)
      return
    }
    if (action == Intent.ACTION_INSERT || action == Intent.ACTION_EDIT) {
      pending = eventJson(intent)
      clear(intent)
      return
    }
    if (action == Intent.ACTION_VIEW || action == Intent.ACTION_SEND) {
      val uri = streamOf(intent) ?: return
      if (!looksLikeCalendar(intent, uri)) return
      pending = readIcs(activity, uri)
      clear(intent)
    }
  }

  private fun streamOf(intent: Intent): Uri? {
    if (intent.action == Intent.ACTION_SEND) {
      @Suppress("DEPRECATION")
      return intent.getParcelableExtra(Intent.EXTRA_STREAM)
    }
    return intent.data
  }

  private fun looksLikeCalendar(intent: Intent, uri: Uri): Boolean {
    val type = intent.type?.lowercase() ?: ""
    if (type == "text/calendar" || type == "application/ics" || type == "text/x-vcalendar") return true
    val name = uri.lastPathSegment?.lowercase() ?: ""
    return name.endsWith(".ics")
  }

  private fun readIcs(activity: Activity, uri: Uri): String {
    return try {
      activity.contentResolver.openInputStream(uri)?.use { input ->
        val buf = ByteArray(MAX_BYTES + 1)
        var n = 0
        while (n < buf.size) {
          val r = input.read(buf, n, buf.size - n)
          if (r < 0) break
          n += r
        }
        if (n > MAX_BYTES) return error("That calendar is too big.")
        val text = String(buf, 0, n, Charsets.UTF_8).removePrefix("\uFEFF")
        if (!text.contains("BEGIN:VCALENDAR", ignoreCase = true)) error("That isn't a calendar file.")
        else json("ics", "text", text)
      } ?: error("Couldn't open that calendar.")
    } catch (_: Exception) {
      error("Couldn't open that calendar.")
    }
  }

  private fun eventJson(intent: Intent): String {
    val title = text(intent, "title", Intent.EXTRA_TITLE)
    val description = text(intent, "description", Intent.EXTRA_TEXT)
    val location = text(intent, "eventLocation")
    val rrule = text(intent, "rrule")
    val allDay = intent.getBooleanExtra("allDay", false) || intent.getIntExtra("allDay", 0) == 1
    val hasBegin = intent.hasExtra("beginTime")
    if (!hasBegin && title.isEmpty()) return error("That event didn't include a day.")
    val begin = intent.getLongExtra("beginTime", 0L)
    val hasEnd = intent.hasExtra("endTime")
    val end = if (hasEnd) intent.getLongExtra("endTime", begin) else begin
    val o = JSONObject()
    o.put("kind", "event")
    o.put("title", title.take(120))
    o.put("description", description.take(4000))
    o.put("location", location.take(200))
    o.put("allDay", allDay)
    o.put("rrule", rrule.take(400))
    if (allDay) {
      val startDay = day(begin, utc = true)
      val last = if (hasEnd && end > begin) day(end - 86_400_000L, utc = true) else startDay
      o.put("day", startDay)
      o.put("endDay", if (last < startDay) startDay else last)
      o.put("start", "")
      o.put("end", "")
      o.put("hasEnd", hasEnd)
    } else if (hasBegin) {
      o.put("day", day(begin, utc = false))
      o.put("start", hm(begin))
      if (hasEnd) {
        o.put("endDay", day(end, utc = false))
        o.put("end", hm(end))
      } else {
        o.put("endDay", day(begin, utc = false))
        o.put("end", "")
      }
      o.put("hasEnd", hasEnd)
    } else {
      return error("That event didn't include a day.")
    }
    return o.toString()
  }

  private fun text(intent: Intent, vararg names: String): String {
    for (name in names) {
      val v = intent.getStringExtra(name)
      if (!v.isNullOrBlank()) return v
    }
    return ""
  }

  private fun day(ms: Long, utc: Boolean): String {
    val cal = Calendar.getInstance(if (utc) TimeZone.getTimeZone("UTC") else TimeZone.getDefault())
    cal.timeInMillis = ms
    return "%04d-%02d-%02d".format(cal.get(Calendar.YEAR), cal.get(Calendar.MONTH) + 1, cal.get(Calendar.DAY_OF_MONTH))
  }

  private fun hm(ms: Long): String {
    val cal = Calendar.getInstance()
    cal.timeInMillis = ms
    return "%02d:%02d".format(cal.get(Calendar.HOUR_OF_DAY), cal.get(Calendar.MINUTE))
  }

  private fun json(kind: String, key: String, value: String): String =
    JSONObject().put("kind", kind).put(key, value).toString()

  private fun error(message: String): String = json("error", "message", message)

  private fun clear(intent: Intent) {
    intent.action = Intent.ACTION_MAIN
    intent.data = null
    intent.replaceExtras(android.os.Bundle())
  }

  class Bridge {
    @JavascriptInterface
    fun take(): String {
      val p = pending ?: return ""
      pending = null
      return p
    }
  }
}
