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
    static volatile long end, lastMovement;
    static WalkService current;
    void checkDeadline() { scheduleStop(); }
    private long started, startWall, notified;
    private int sessionSteps, gpsSteps;
    private boolean usedGps;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable check = this::scheduleStop;

    private PendingIntent safety() {
        return PendingIntent.getBroadcast(this, 42, new Intent(this, TrackerReceiver.class)
            .setAction("expire"), PendingIntent.FLAG_IMMUTABLE);
    }

    private boolean expired() {
        if (SystemClock.elapsedRealtime() < WalkMath.cutoff(end,lastMovement)) return false;
        warning = "Tracking ended automatically.";
        stopSelf();
        return true;
    }

    private void scheduleStop() {
        if (!running || expired()) return;
        long at = WalkMath.cutoff(end,lastMovement);
        handler.removeCallbacks(check);
        handler.postDelayed(check, Math.max(1, at-SystemClock.elapsedRealtime()));
        getSystemService(AlarmManager.class).setAndAllowWhileIdle(
            AlarmManager.ELAPSED_REALTIME_WAKEUP, at, safety());
    }

    private void saveWalk() {
        if (!running || sessionSteps == 0) return;
        long now = SystemClock.elapsedRealtime();
        long elapsed = (now >= lastMovement + 600000L ? lastMovement : Math.min(now,end))-started;
        String json = new com.getcapacitor.JSObject().put("start",startWall)
            .put("seconds",Math.max(1,elapsed/1000)).put("steps",sessionSteps)
            .put("gpsSteps",gpsSteps).put("metres",usedGps?walkMetres:0).toString();
        totals.edit().putString("walk-"+startWall,json).apply();
    }


    public IBinder onBind(Intent i) { return null; }
    public void onCreate() {
        super.onCreate();
        current = this;
        totals = getSharedPreferences(FILE, 0);
        sensors = getSystemService(SensorManager.class);
        locations = getSystemService(LocationManager.class);
        getSystemService(NotificationManager.class).createNotificationChannel(
            new NotificationChannel("steps", "Step tracking", NotificationManager.IMPORTANCE_LOW));
    }

    private void foreground(boolean walk, boolean refreshOnly) {
        int type = Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH : 0;
        if (walk) type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION;
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop = PendingIntent.getService(this, 1, new Intent(this, WalkService.class).setAction("stop"), PendingIntent.FLAG_IMMUTABLE);
        int today = totals.getInt("s"+LocalDate.now(),0);
        Notification n = new Notification.Builder(this,"steps").setSmallIcon(android.R.drawable.ic_menu_directions)
            .setContentTitle(walk ? "Outlift · GPS walk" : "Outlift · Counting steps")
            .setContentText(today+" steps today · "+(walk ? walkMetres+" m GPS" : "Tap for progress")).setOnlyAlertOnce(true).setOngoing(true).setContentIntent(open)
            .addAction(new Notification.Action.Builder(null, "Stop tracking", stop).build()).build();
        if (refreshOnly) getSystemService(NotificationManager.class).notify(41,n);
        else startForeground(41, n, type);
        notified = SystemClock.elapsedRealtime();
        StepsWidget.refresh(this);
    }

    public int onStartCommand(Intent i, int flags, int startId) {
        if (i == null || "stop".equals(i.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }
        warning = "";
        boolean walk = "gps".equals(i.getAction());
        try {
            if (running && expired()) return START_NOT_STICKY;
            foreground(walk,false);
            if (!running) {
                Sensor counter = sensors.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
                if (counter == null || !sensors.registerListener(this, counter, SensorManager.SENSOR_DELAY_NORMAL, 5000000)) {
                    warning = "No usable step counter on this phone.";
                    stopSelf();
                    return START_NOT_STICKY;
                }
                started = lastMovement = SystemClock.elapsedRealtime();
                startWall = System.currentTimeMillis();
                end = started + WalkMath.limit(i.getIntExtra("minutes",60));
                walkMetres = 0;
                running = true;
                scheduleStop();
            }
            locations.removeUpdates(this);
            gps = false;
            anchor = null;
            if (walk) {
                if (locations.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                    locations.requestLocationUpdates(LocationManager.GPS_PROVIDER, 6000, 5, this);
                    usedGps = true;
                    gps = true;
                    warning = "Waiting for a clear GPS signal and steps.";
                } else {
                    warning = "Turn on device location to start a GPS walk.";
                    foreground(false,false);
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
        if (!running || expired() || ms <= lastMs || value < 0) return;
        if (ms < started && last >= 0) return;
        int count = WalkMath.delta(last, value, ms - lastMs);
        if (last != value && count == 0) anchor = null;
        last = value;
        lastMs = Math.max(started,ms);
        ready = true;
        if (count > 0) {
            lastMovement = ms;
            sessionSteps += count;
            if (gps) gpsSteps += count;
            String key = "s" + date(ms);
            totals.edit().putInt(key, totals.getInt(key,0) + count).apply();
            if (ms - notified >= 30000) {
                foreground(gps,true);
                saveWalk();
            }
        }
    }

    public void onLocationChanged(Location fix) {
        if (!gps || expired() || !ready || !fix.hasAccuracy() || fix.getAccuracy() > 15 || fix.isFromMockProvider()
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
        saveWalk();
        handler.removeCallbacks(check);
        getSystemService(AlarmManager.class).cancel(safety());
        running = gps = ready = false;
        StepsWidget.refresh(this);
        sensors.unregisterListener(this);
        locations.removeUpdates(this);
        stopForeground(STOP_FOREGROUND_REMOVE);
        current = null;
        super.onDestroy();
    }
}
