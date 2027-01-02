package com.sunzid.outlift;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.hardware.*;
import android.location.*;
import android.os.*;
import java.time.*;

public final class WalkService extends Service implements SensorEventListener, LocationListener {
    static volatile boolean running, gps, ready;
    static volatile int walkMetres;
    static volatile String warning = "";
    static final String FILE = "daily-motion";
    private SharedPreferences totals;
    private SensorManager sensors;
    private LocationManager locations;
    private int last = -1, anchorSteps;
    private long lastMs;
    private Location anchor;

    public IBinder onBind(Intent i) { return null; }
    public void onCreate() {
        super.onCreate();
        totals = getSharedPreferences(FILE, 0);
        sensors = getSystemService(SensorManager.class);
        locations = getSystemService(LocationManager.class);
        getSystemService(NotificationManager.class).createNotificationChannel(
            new NotificationChannel("steps", "Step tracking", NotificationManager.IMPORTANCE_LOW));
    }

    private void foreground(boolean walk) {
        int type = Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH : 0;
        if (walk) type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION;
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop = PendingIntent.getService(this, 1, new Intent(this, WalkService.class).setAction("stop"), PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(this,"steps").setSmallIcon(android.R.drawable.ic_menu_directions)
            .setContentTitle(walk ? "Outlift · GPS walk" : "Outlift · Counting steps")
            .setContentText("Tap to view today’s progress").setOngoing(true).setContentIntent(open)
            .addAction(new Notification.Action.Builder(null, "Stop tracking", stop).build()).build();
        startForeground(41, n, type);
    }

    public int onStartCommand(Intent i, int flags, int startId) {
        if (i == null || "stop".equals(i.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }
        warning = "";
        boolean walk = "gps".equals(i.getAction());
        try {
            foreground(walk);
            if (!running) {
                Sensor counter = sensors.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
                if (counter == null || !sensors.registerListener(this, counter, SensorManager.SENSOR_DELAY_NORMAL)) {
                    warning = "No usable step counter on this phone.";
                    stopSelf();
                    return START_NOT_STICKY;
                }
                running = true;
            }
            locations.removeUpdates(this);
            gps = false;
            anchor = null;
            if (walk) {
                if (locations.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                    locations.requestLocationUpdates(LocationManager.GPS_PROVIDER, 3000, 0, this);
                    walkMetres = 0;
                    gps = true;
                    warning = "Waiting for a clear GPS signal and steps.";
                } else {
                    warning = "Turn on device location to start a GPS walk.";
                    foreground(false);
                }
            }
        } catch (RuntimeException e) {
            warning = "Tracking stopped. Check motion and location permissions.";
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    static String date(long elapsedMs) {
        long wall = System.currentTimeMillis() - (SystemClock.elapsedRealtime() - elapsedMs);
        return Instant.ofEpochMilli(wall).atZone(ZoneId.systemDefault()).toLocalDate().toString();
    }

    public void onSensorChanged(SensorEvent e) {
        long ms = e.timestamp / 1000000;
        int value = (int)e.values[0];
        if (ms <= lastMs || value < 0) return;
        int count = WalkMath.delta(last, value, ms - lastMs);
        if (last != value && count == 0) anchor = null;
        last = value;
        lastMs = ms;
        ready = true;
        if (count > 0) {
            String key = "s" + date(ms);
            totals.edit().putInt(key, totals.getInt(key,0) + count).apply();
        }
    }

    public void onLocationChanged(Location fix) {
        if (!gps || !ready || !fix.hasAccuracy() || fix.getAccuracy() > 15 || fix.isFromMockProvider()
                || SystemClock.elapsedRealtimeNanos() - fix.getElapsedRealtimeNanos() > 10000000000L) return;
        if (anchor != null) {
            long elapsed = (fix.getElapsedRealtimeNanos() - anchor.getElapsedRealtimeNanos()) / 1000000;
            float metres = anchor.distanceTo(fix);
            if (elapsed <= 0) return;
            if (WalkMath.walking(metres, Math.max(anchor.getAccuracy(),fix.getAccuracy()), elapsed, last - anchorSteps)) {
                String key = "m" + date(fix.getElapsedRealtimeNanos()/1000000);
                walkMetres += Math.round(metres);
                totals.edit().putFloat(key, totals.getFloat(key,0) + metres).apply();
                warning = "";
            } else if (elapsed < 45000 && metres <= 4 * elapsed / 1000.0) return;
        }
        anchor = fix;
        anchorSteps = last;
    }

    public void onProviderDisabled(String provider) { warning = "GPS unavailable. Step counting continues."; anchor = null; }
    public void onProviderEnabled(String provider) {}
    public void onStatusChanged(String provider, int status, Bundle extras) {}
    public void onAccuracyChanged(Sensor sensor,int value) {}
    public void onDestroy() {
        running = gps = ready = false;
        sensors.unregisterListener(this);
        locations.removeUpdates(this);
        stopForeground(STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }
}
