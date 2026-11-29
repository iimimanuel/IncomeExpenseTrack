package __PACKAGE__

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews

class PocketWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    val actions = listOf(R.id.pocket_expense to "expense", R.id.pocket_income to "income")
    for (id in ids) {
      val views = RemoteViews(context.packageName, R.layout.pocket_widget)
      for ((button, action) in actions) {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse("pocketsense:///?quick=$action"), context, MainActivity::class.java)
        intent.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        val pending = PendingIntent.getActivity(context, button, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        views.setOnClickPendingIntent(button, pending)
      }
      manager.updateAppWidget(id, views)
    }
  }
}
