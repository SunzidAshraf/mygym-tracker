package com.sunzid.outlift;

import android.app.*;
import android.content.*;
import android.os.*;


public final class TrackerReceiver extends BroadcastReceiver {
    private static PendingIntent alarm(Context c) {
        return PendingIntent.getBroadcast(c, 43, new Intent(c,TrackerReceiver.class)
            .setAction("rest"), PendingIntent.FLAG_IMMUTABLE);
    }

    static void schedule(Context c,long deadline,boolean sound,boolean vibrate) {
        AlarmManager manager=c.getSystemService(AlarmManager.class);
        manager.cancel(alarm(c));
        c.getSystemService(NotificationManager.class).cancel(43);
        c.getSharedPreferences("timer",0).edit().putLong("deadline",deadline)
            .putBoolean("sound",sound).putBoolean("vibrate",vibrate).apply();
        if (deadline<=System.currentTimeMillis() || (!sound&&!vibrate)) return;
        if(Build.VERSION.SDK_INT<31 || manager.canScheduleExactAlarms()) {
            try {
                manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,deadline,alarm(c));
                return;
            } catch(SecurityException ignored) {}
        }
        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,deadline,alarm(c));
    }

    public void onReceive(Context c, Intent i) {
        if ("expire".equals(i.getAction())) {
            if (WalkService.current != null) WalkService.current.checkDeadline();
            return;
        }
        if (!"rest".equals(i.getAction())) return;
        SharedPreferences prefs=c.getSharedPreferences("timer",0);
        long late=System.currentTimeMillis()-prefs.getLong("deadline",0);
        if(late<0 || late>120000 || MainActivity.visible) return;
        boolean sound=prefs.getBoolean("sound",false), vibrate=prefs.getBoolean("vibrate",false);
        if(!sound&&!vibrate)return;
        String id="rest-"+sound+"-"+vibrate;
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        NotificationChannel channel=new NotificationChannel(id,"Rest timer "+(sound?"sound ":"")+(vibrate?"vibration":""),NotificationManager.IMPORTANCE_HIGH);
        if(!sound)channel.setSound(null,null);
        channel.enableVibration(vibrate);
        nm.createNotificationChannel(channel);
        PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,MainActivity.class),PendingIntent.FLAG_IMMUTABLE);
        nm.notify(43,new Notification.Builder(c,id).setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle("Outlift · Rest complete").setContentText("Tap to return to your workout.")
            .setContentIntent(open).setAutoCancel(true).setTimeoutAfter(120000).build());
    }
}
