package com.sunzid.outlift;

import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;
import java.time.*;
import java.time.format.DateTimeFormatter;

public final class StepsWidget extends AppWidgetProvider {
    static void refresh(Context context) {
        AppWidgetManager manager=AppWidgetManager.getInstance(context);
        int[] ids=manager.getAppWidgetIds(new ComponentName(context,StepsWidget.class));
        if(ids.length>0)new StepsWidget().onUpdate(context,manager,ids);
    }

    public void onUpdate(Context context,AppWidgetManager manager,int[] ids) {
        int count=context.getSharedPreferences(WalkService.FILE,0).getInt("s"+LocalDate.now(),0);
        RemoteViews view=new RemoteViews(context.getPackageName(),R.layout.steps_widget);
        view.setTextViewText(R.id.step_count,count+" steps");
        view.setTextViewText(R.id.step_date,"Outlift · "+LocalDateTime.now().format(DateTimeFormatter.ofPattern("MMM d, HH:mm")));
        view.setOnClickPendingIntent(R.id.steps_box,PendingIntent.getActivity(context,0,
            new Intent(context,MainActivity.class),PendingIntent.FLAG_IMMUTABLE));
        manager.updateAppWidget(ids,view);
    }
}
