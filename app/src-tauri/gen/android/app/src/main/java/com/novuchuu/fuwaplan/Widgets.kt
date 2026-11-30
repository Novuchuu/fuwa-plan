package com.novuchuu.fuwaplan

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.os.Bundle
import android.text.TextUtils
import android.text.TextPaint
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.Calendar

/*
 * Fuwa Plan's home-screen widgets. The page writes a small summary to widget.json (save_widget in
 * src-tauri/src/lib.rs, built in src/lib/widgets.ts); these only read it and draw it as one picture.
 * A tap opens the app. Nothing here talks to the network or reads anything else.
 *
 * - Today (4×2): today's day bar with the flower at now, the free time, and what's next.
 * - Due next (2×2 and up): what's due soonest, overdue first. Small shows the next one, medium three, large as
 *   many as fit.
 */
internal object PlanWidgets {
  val PROVIDERS: List<Class<out AppWidgetProvider>> = listOf(TodayWidget::class.java, DueWidget::class.java)

  const val BG = 0xFFFBF8F4.toInt()
  const val INK = 0xFF3B3744.toInt()
  const val SOFT = 0xFF6E6878.toInt()
  const val FAINT = 0xFF8A8393.toInt()
  const val TRACK = 0xFFEDE8EF.toInt()
  const val RULE = 0xFFEDE8EF.toInt()
  const val ROSE = 0xFF9E5468.toInt()
  const val SAGE = 0xFF4F6E5D.toInt()
  const val RED = 0xFFE0363C.toInt()

  /** The summary, or null before the app has written one. The newest copy wins if both places exist. */
  fun read(ctx: Context): JSONObject? {
    val found = listOf(File(ctx.dataDir, "widget.json"), File(ctx.filesDir, "widget.json"))
      .filter { it.isFile && it.length() in 1..(32 * 1024) }
      .maxByOrNull { it.lastModified() } ?: return null
    return try { JSONObject(found.readText(Charsets.UTF_8)) } catch (e: Exception) { null }
  }

  /** Redraw every placed widget (when the app goes to the background). */
  fun refreshAll(ctx: Context) {
    val mgr = AppWidgetManager.getInstance(ctx)
    for (cls in PROVIDERS) {
      val ids = mgr.getAppWidgetIds(ComponentName(ctx, cls))
      if (ids.isEmpty()) continue
      ctx.sendBroadcast(Intent(ctx, cls).apply {
        action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
        putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
      })
    }
  }

  fun openApp(ctx: Context, code: Int): PendingIntent {
    val i = Intent(ctx, MainActivity::class.java).apply {
      action = "com.novuchuu.fuwaplan.WIDGET.$code"
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
    }
    return PendingIntent.getActivity(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  fun color(s: String?, fallback: Int): Int = try { if (s.isNullOrEmpty()) fallback else Color.parseColor(s) } catch (e: Exception) { fallback }

  /** The widget's size in pixels (its size on screen, at most twice the screen density to stay small). */
  fun sizeOf(ctx: Context, opts: Bundle?, wDp: Int, hDp: Int): Triple<Int, Int, Float> {
    val w = opts?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH)?.takeIf { it > 0 } ?: wDp
    val h = opts?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)?.takeIf { it > 0 } ?: hDp
    val d = ctx.resources.displayMetrics.density.coerceAtMost(2.5f)
    return Triple((w * d).toInt().coerceIn(80, 1400), (h * d).toInt().coerceIn(80, 1400), d)
  }

  fun text(d: Float, size: Float, col: Int, bold: Boolean = false) = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
    textSize = size * d
    color = col
    typeface = Typeface.create(Typeface.DEFAULT, if (bold) Typeface.BOLD else Typeface.NORMAL)
  }

  fun fit(s: String, p: TextPaint, width: Float): String = TextUtils.ellipsize(s, p, width, TextUtils.TruncateAt.END).toString()

  fun card(w: Int, h: Int, d: Float): Pair<Bitmap, Canvas> {
    val b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val c = Canvas(b)
    c.drawRoundRect(RectF(0f, 0f, w.toFloat(), h.toFloat()), 22 * d, 22 * d, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = BG })
    return b to c
  }

  /** The Fuwa flower, centred at (cx, cy). */
  fun flower(c: Canvas, cx: Float, cy: Float, r: Float) {
    val petal = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xFFE3B7C2.toInt() }
    val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = BG; style = Paint.Style.STROKE; strokeWidth = r * 0.12f }
    for (i in 0 until 5) {
      val a = Math.toRadians(-90.0 + i * 72.0)
      val px = cx + Math.cos(a).toFloat() * r * 0.55f
      val py = cy + Math.sin(a).toFloat() * r * 0.55f
      c.drawCircle(px, py, r * 0.42f, petal)
      c.drawCircle(px, py, r * 0.42f, ring)
    }
    c.drawCircle(cx, cy, r * 0.28f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xFFF2D38A.toInt() })
  }

  /** Where now is on the bar (0–1), or null outside its hours. */
  fun nowPos(from: Int, to: Int): Float? {
    val cal = Calendar.getInstance()
    val m = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
    if (m < from * 60 || m > to * 60) return null
    return (m - from * 60f) / ((to - from) * 60f)
  }

  /** The day bar: events as blocks, flags above (start hollow, end filled), a diamond for a moment, dots below for things due. */
  fun bar(c: Canvas, x: Float, y: Float, w: Float, d: Float, s: JSONObject, now: Float?) {
    val h = 14 * d
    val track = RectF(x, y, x + w, y + h)
    val p = Paint(Paint.ANTI_ALIAS_FLAG)
    p.color = TRACK
    c.drawRoundRect(track, h / 2, h / 2, p)
    c.save()
    val clip = Path().apply { addRoundRect(track, h / 2, h / 2, Path.Direction.CW) }
    c.clipPath(clip)
    val segs = s.optJSONArray("segs") ?: JSONArray()
    for (i in 0 until segs.length()) {
      val g = segs.optJSONObject(i) ?: continue
      p.color = color(g.optString("c"), 0xFF9BB9CE.toInt())
      c.drawRoundRect(RectF(x + w * g.optDouble("f", 0.0).toFloat(), y, x + w * g.optDouble("t", 0.0).toFloat(), y + h), h / 2, h / 2, p)
    }
    c.restore()
    val marks = s.optJSONArray("marks") ?: JSONArray()
    for (i in 0 until marks.length()) {
      val m = marks.optJSONObject(i) ?: continue
      val mx = (x + w * m.optDouble("p", 0.0).toFloat()).coerceIn(x + d, x + w - d)
      p.color = color(m.optString("c"), INK)
      p.style = Paint.Style.FILL
      when (m.optString("k")) {
        "due" -> {
          c.drawRect(mx - d, y + h * 0.6f, mx + d, y + h + 5 * d, p)
          c.drawCircle(mx, y + h + 7 * d, 4 * d, p)
        }
        "moment" -> {
          val edge = mx < x + 8 * d || mx > x + w - 8 * d
          c.drawRect(mx - d, y - 2 * d, mx + d, if (edge) y + h / 2 else y + h, p)
          val gx = if (mx > x + w - 8 * d) mx - 3 * d else mx + 3 * d
          val gem = Path().apply { moveTo(gx, y - 4 * d); lineTo(gx + 2 * d, y - 2 * d); lineTo(gx, y); lineTo(gx - 2 * d, y - 2 * d); close() }
          c.drawPath(gem, p)
        }
        else -> {
          val start = m.optString("k") == "start"
          c.drawRect(mx - d, y - 9 * d, mx + d, y + h * 0.7f, p)
          val fx = if (start) mx else mx - 10 * d
          val flag = Path().apply {
            if (start) { moveTo(fx, y - 10 * d); lineTo(fx + 10 * d, y - 10 * d); lineTo(fx + 7.5f * d, y - 6 * d); lineTo(fx + 10 * d, y - 2 * d); lineTo(fx, y - 2 * d) }
            else { moveTo(fx + 10 * d, y - 10 * d); lineTo(fx, y - 10 * d); lineTo(fx + 2.5f * d, y - 6 * d); lineTo(fx, y - 2 * d); lineTo(fx + 10 * d, y - 2 * d) }
            close()
          }
          if (start) {
            c.drawPath(flag, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = BG })
            c.drawPath(flag, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = p.color; style = Paint.Style.STROKE; strokeWidth = 1.6f * d })
          } else c.drawPath(flag, p)
        }
      }
    }
    if (now != null) flower(c, x + w * now, y + h / 2, 11 * d)
  }
}

/** Today: the day bar, free time, and what's next today. */
class TodayWidget : AppWidgetProvider() {
  override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
    for (id in ids) draw(ctx, mgr, id)
  }

  override fun onAppWidgetOptionsChanged(ctx: Context, mgr: AppWidgetManager, id: Int, opts: Bundle) = draw(ctx, mgr, id)

  private fun draw(ctx: Context, mgr: AppWidgetManager, id: Int) {
    val (w, h, d) = PlanWidgets.sizeOf(ctx, mgr.getAppWidgetOptions(id), 250, 120)
    val (bmp, c) = PlanWidgets.card(w, h, d)
    val s = PlanWidgets.read(ctx)
    val pad = 14 * d
    val inner = w - 2 * pad
    if (s == null) {
      c.drawText("Open Fuwa Plan once", pad, pad + 16 * d, PlanWidgets.text(d, 14f, PlanWidgets.SOFT, true))
    } else {
      val head = PlanWidgets.text(d, 12f, PlanWidgets.ROSE, true)
      c.drawText(s.optString("head"), pad, pad + 12 * d, head)
      val free = PlanWidgets.text(d, 12f, if (s.optBoolean("packed")) PlanWidgets.ROSE else PlanWidgets.SAGE, true)
      val ft = s.optString("free")
      c.drawText(ft, w - pad - free.measureText(ft), pad + 12 * d, free)
      val barY = pad + 36 * d
      PlanWidgets.bar(c, pad, barY, inner, d, s, PlanWidgets.nowPos(s.optInt("from", 6), s.optInt("to", 24)))
      var y = barY + 44 * d
      val next = s.optJSONArray("next") ?: JSONArray()
      val tp = PlanWidgets.text(d, 11f, PlanWidgets.FAINT, true)
      val np = PlanWidgets.text(d, 14f, PlanWidgets.INK, true)
      if (next.length() == 0) c.drawText("Nothing else today", pad, y, PlanWidgets.text(d, 13f, PlanWidgets.SOFT))
      for (i in 0 until next.length()) {
        if (y > h - pad) break
        val n = next.optJSONObject(i) ?: continue
        val dot = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = PlanWidgets.color(n.optString("c"), PlanWidgets.INK) }
        c.drawCircle(pad + 4 * d, y - 5 * d, 4 * d, dot)
        c.drawText(n.optString("time"), pad + 14 * d, y, tp)
        c.drawText(PlanWidgets.fit(n.optString("title"), np, inner - 80 * d), pad + 80 * d, y, np)
        y += 22 * d
      }
    }
    val rv = RemoteViews(ctx.packageName, R.layout.w_canvas)
    rv.setImageViewBitmap(R.id.w_img, bmp)
    rv.setContentDescription(R.id.w_img, if (s == null) "Fuwa Plan" else "Fuwa Plan today, ${s.optString("free")}")
    rv.setOnClickPendingIntent(R.id.w_img, PlanWidgets.openApp(ctx, 1))
    mgr.updateAppWidget(id, rv)
  }
}

/** Due next: as many due things as fit, overdue first. */
class DueWidget : AppWidgetProvider() {
  override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
    for (id in ids) draw(ctx, mgr, id)
  }

  override fun onAppWidgetOptionsChanged(ctx: Context, mgr: AppWidgetManager, id: Int, opts: Bundle) = draw(ctx, mgr, id)

  private fun draw(ctx: Context, mgr: AppWidgetManager, id: Int) {
    val (w, h, d) = PlanWidgets.sizeOf(ctx, mgr.getAppWidgetOptions(id), 120, 120)
    val (bmp, c) = PlanWidgets.card(w, h, d)
    val s = PlanWidgets.read(ctx)
    val pad = 14 * d
    val inner = w - 2 * pad
    val due = s?.optJSONArray("due") ?: JSONArray()
    val small = h < 150 * d && w < 200 * d
    val label = PlanWidgets.text(d, 10f, PlanWidgets.SOFT, true).apply { letterSpacing = 0.08f }
    c.drawText("DUE NEXT", pad, pad + 10 * d, label)
    val over = s?.optInt("overdue", 0) ?: 0
    if (over > 0) {
      val op = PlanWidgets.text(d, 10f, PlanWidgets.RED, true).apply { letterSpacing = 0.08f }
      val t = "$over OVERDUE"
      if (!small) c.drawText(t, w - pad - op.measureText(t), pad + 10 * d, op)
    }
    if (s == null || due.length() == 0) {
      c.drawText(if (s == null) "Open Fuwa Plan once" else "Nothing due. Nice.", pad, pad + 36 * d, PlanWidgets.text(d, 14f, PlanWidgets.SOFT, true))
    } else if (small) {
      /* Small: the next one, big. */
      val n = due.optJSONObject(0)!!
      val col = if (n.optBoolean("over")) PlanWidgets.RED else PlanWidgets.color(n.optString("c"), PlanWidgets.INK)
      val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = col; style = Paint.Style.STROKE; strokeWidth = 3 * d }
      c.drawCircle(pad + 11 * d, pad + 38 * d, 10 * d, ring)
      val tp = PlanWidgets.text(d, 16f, PlanWidgets.INK, true)
      var y = pad + 76 * d
      c.drawText(PlanWidgets.fit(n.optString("title"), tp, inner), pad, y, tp)
      y += 18 * d
      c.drawText(PlanWidgets.fit(n.optString("when"), PlanWidgets.text(d, 12f, PlanWidgets.SOFT), inner), pad, y, PlanWidgets.text(d, 12f, PlanWidgets.SOFT))
      val lp = PlanWidgets.text(d, 13f, col, true)
      val lt = n.optString("left")
      c.drawText(lt, w - pad - lp.measureText(lt), pad + 43 * d, lp)
    } else {
      /* Medium shows three; large as many as fit. */
      val row = 34 * d
      var y = pad + 22 * d
      val most = if (h < 220 * d) 3 else Int.MAX_VALUE
      val np = PlanWidgets.text(d, 14f, PlanWidgets.INK, true)
      val wp = PlanWidgets.text(d, 11f, PlanWidgets.SOFT)
      for (i in 0 until minOf(due.length(), most)) {
        if (y + row > h - pad / 2) break
        val n = due.optJSONObject(i) ?: continue
        val col = if (n.optBoolean("over")) PlanWidgets.RED else PlanWidgets.color(n.optString("c"), PlanWidgets.INK)
        c.drawLine(pad, y, w - pad, y, Paint().apply { color = PlanWidgets.RULE; strokeWidth = d })
        val cy = y + row / 2
        c.drawCircle(pad + 9 * d, cy, 8 * d, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = col; style = Paint.Style.STROKE; strokeWidth = 2.6f * d })
        val lp = PlanWidgets.text(d, 12f, col, true)
        val lt = n.optString("left")
        val lw = lp.measureText(lt)
        c.drawText(lt, w - pad - lw, cy + 4 * d, lp)
        val tw = inner - 28 * d - lw - 8 * d
        c.drawText(PlanWidgets.fit(n.optString("title"), np, tw), pad + 26 * d, cy - 1 * d, np)
        c.drawText(PlanWidgets.fit(n.optString("when"), wp, tw), pad + 26 * d, cy + 12 * d, wp)
        y += row
      }
    }
    val rv = RemoteViews(ctx.packageName, R.layout.w_canvas)
    rv.setImageViewBitmap(R.id.w_img, bmp)
    rv.setContentDescription(R.id.w_img, "Fuwa Plan, ${due.length()} due soon")
    rv.setOnClickPendingIntent(R.id.w_img, PlanWidgets.openApp(ctx, 2))
    mgr.updateAppWidget(id, rv)
  }
}
