package __PACKAGE__

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class ReceiptWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    render(context, manager, ids)
  }

  override fun onDisabled(context: Context) {
    preferences(context).edit().remove(SNAPSHOT).apply()
  }

  companion object {
    private const val SNAPSHOT = "snapshot"

    private fun preferences(context: Context) =
      context.getSharedPreferences("receipt_widget", Context.MODE_PRIVATE)

    fun sync(context: Context, snapshot: String) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, ReceiptWidget::class.java))
      if (ids.isEmpty()) return
      preferences(context).edit().putString(SNAPSHOT, snapshot).apply()
      render(context, manager, ids)
    }

    private fun render(context: Context, manager: AppWidgetManager, ids: IntArray) {
      val snapshot = preferences(context).getString(SNAPSHOT, null)?.let { JSONObject(it) }
      val now = Date()
      val monthKey = SimpleDateFormat("yyyy-MM", Locale.US).format(now)
      val monthLabel = SimpleDateFormat("MMM yyyy", Locale.US).format(now).uppercase(Locale.US)
      val empty = context.getString(R.string.pocket_receipt_empty)
      val balance = snapshot?.optString("balance", empty) ?: empty
      val zero = snapshot?.optString("zero", empty) ?: empty
      val spent = snapshot?.optJSONObject("monthlySpending")?.optString(monthKey, zero) ?: zero
      val intent = Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      val openApp = PendingIntent.getActivity(context, R.id.pocket_receipt, intent, PendingIntent.FLAG_IMMUTABLE)
      val views = RemoteViews(context.packageName, R.layout.pocket_receipt)
      views.setOnClickPendingIntent(R.id.pocket_receipt, openApp)
      views.setTextViewText(R.id.pocket_receipt_month, monthLabel)
      views.setTextViewText(R.id.pocket_receipt_balance, balance)
      views.setTextViewText(R.id.pocket_receipt_spent, spent)
      manager.updateAppWidget(ids, views)
    }
  }
}
