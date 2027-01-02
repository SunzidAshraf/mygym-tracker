package com.sunzid.outlift;

import android.Manifest;
import android.content.*;
import android.hardware.*;
import android.health.connect.*;
import android.health.connect.datatypes.StepsRecord;
import android.os.*;
import android.print.PrintManager;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.io.OutputStream;
import java.time.*;


@CapacitorPlugin(name="Walking", permissions={
    @Permission(alias="motion", strings={Manifest.permission.ACTIVITY_RECOGNITION}),
    @Permission(alias="location", strings={Manifest.permission.ACCESS_COARSE_LOCATION,Manifest.permission.ACCESS_FINE_LOCATION}),
    @Permission(alias="notice", strings={Manifest.permission.POST_NOTIFICATIONS}),
    @Permission(alias="health", strings={"android.permission.health.READ_STEPS"})
})
public class WalkingPlugin extends Plugin {
    @PluginMethod public void rest(PluginCall call) {
        TrackerReceiver.schedule(getContext(),call.getLong("deadline",0L),
            call.getBoolean("sound",false),call.getBoolean("vibrate",false));
        call.resolve();
    }

    @PluginMethod public void notices(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notice")!=PermissionState.GRANTED)
            requestPermissionForAlias("notice",call,"noticeResult");
        else noticeResult(call);
    }

    @PermissionCallback private void noticeResult(PluginCall call) {
        if (getContext().getSystemService(android.app.NotificationManager.class).areNotificationsEnabled())
            call.resolve();
        else call.reject("Enable Outlift notifications in Android settings for background alerts.");
    }

    @PluginMethod public void read(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(WalkService.FILE,0);

        JSObject days = new JSObject();
        JSObject walks = new JSObject();
        // Home only shows today. Leave older walks on disk until Progress or export needs them.
        String day = call.getString("day");
        java.util.Set<String> keys = day == null ? prefs.getAll().keySet() : java.util.Collections.singleton("s"+day);
        for (String k : keys) {
            if (k.startsWith("walk-")) {
                try { walks.put(k,new org.json.JSONObject(prefs.getString(k,""))); }
                catch (org.json.JSONException ignored) {}
                continue;
            }
            if (!k.startsWith("s") && !k.startsWith("m")) continue;
            String date = k.substring(1);
            if (days.has(date)) continue;
            days.put(date, new JSObject().put("steps",prefs.getInt("s"+date,0))
                .put("metres",Math.round(prefs.getFloat("m"+date,0))));
        }
        call.resolve(new JSObject().put("days",days).put("walks",walks)
            .put("remaining",Math.max(0,WalkService.end-SystemClock.elapsedRealtime()))
            .put("supported",getContext().getSystemService(SensorManager.class).getDefaultSensor(Sensor.TYPE_STEP_COUNTER)!=null)
            .put("running",WalkService.running).put("gps",WalkService.gps).put("walkMetres",WalkService.walkMetres).put("ready",WalkService.ready)
            .put("health",Build.VERSION.SDK_INT>=34).put("warning",WalkService.warning));
    }

    @PluginMethod public void track(PluginCall call) {
        if (call.getBoolean("requiresRunning",false) && !WalkService.running) {
            call.reject("Tracking ended. Start the step counter again.");
            return;
        }
        if ("stop".equals(call.getString("mode"))) {
            getContext().stopService(new Intent(getContext(),WalkService.class));
            call.resolve();
        } else if (getPermissionState("motion")!=PermissionState.GRANTED)
            requestPermissionForAlias("motion",call,"motion");
        else motion(call);
    }

    @PermissionCallback private void motion(PluginCall call) {
        if (getPermissionState("motion")!=PermissionState.GRANTED) {
            call.reject("Allow Physical activity in Android settings to count steps.");
            return;
        }
        if ("gps".equals(call.getString("mode")) && getPermissionState("location")!=PermissionState.GRANTED)
            requestPermissionForAlias("location",call,"location");
        else location(call);
    }

    @PermissionCallback private void location(PluginCall call) {
        if ("gps".equals(call.getString("mode")) && getPermissionState("location")!=PermissionState.GRANTED) {
            call.reject("GPS walks require precise location while using the app.");
            return;
        }
        if (!WalkService.running && Build.VERSION.SDK_INT>=33 && getPermissionState("notice")!=PermissionState.GRANTED)
            requestPermissionForAlias("notice",call,"start");
        else start(call);
    }

    @PermissionCallback private void start(PluginCall call) {
        try {
            getContext().startForegroundService(new Intent(getContext(),WalkService.class).setAction(call.getString("mode")).putExtra("minutes",call.getInt("minutes",60)));
            call.resolve();
        } catch(RuntimeException e) { call.reject("Open Outlift and check Android tracking permissions."); }
    }

    @PluginMethod public void compare(PluginCall call) {
        if (Build.VERSION.SDK_INT<34) { call.reject("Requires Android 14 or newer."); return; }
        if (getPermissionState("health")!=PermissionState.GRANTED)
            requestPermissionForAlias("health",call,"health");
        else health(call);
    }

    @PermissionCallback private void health(PluginCall call) {
        if (Build.VERSION.SDK_INT<34 || getPermissionState("health")!=PermissionState.GRANTED) {
            call.reject("Allow read access to steps in Health Connect.");
            return;
        }
        Health.read(getContext(),call);
    }

    // Isolate Android 14 classes so earlier phones can still load the plugin.
    private static class Health {
        static void read(Context ctx,PluginCall call) {
            try {
                Instant from=LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant();
                TimeRangeFilter period=new TimeInstantRangeFilter.Builder().setStartTime(from).setEndTime(Instant.now()).build();
                AggregateRecordsRequest<Long> query=new AggregateRecordsRequest.Builder<Long>(period)
                    .addAggregationType(StepsRecord.STEPS_COUNT_TOTAL).build();
                ctx.getSystemService(HealthConnectManager.class).aggregate(query,ctx.getMainExecutor(),
                    new OutcomeReceiver<AggregateRecordsResponse<Long>,HealthConnectException>() {
                        public void onResult(AggregateRecordsResponse<Long> response) {
                            Long count=response.get(StepsRecord.STEPS_COUNT_TOTAL);
                            if (count==null) call.reject("No Health Connect steps available today.");
                            else call.resolve(new JSObject().put("steps",count));
                        }
                        public void onError(HealthConnectException e) { call.reject("Health Connect could not read today’s steps."); }
                    });
            } catch(RuntimeException e) { call.reject("Health Connect unavailable."); }
        }
    }

    @PluginMethod public void saveFile(PluginCall call) {
        Intent pick=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("mime")).putExtra(Intent.EXTRA_TITLE,call.getString("name"));
        startActivityForResult(call,pick,"writeFile");
    }

    @ActivityCallback private void writeFile(PluginCall call,ActivityResult result) {
        if(call==null)return;
        Intent data=result.getData();
        if(result.getResultCode()!=android.app.Activity.RESULT_OK || data==null || data.getData()==null) {
            call.reject("Export cancelled."); return;
        }
        try(OutputStream out=getContext().getContentResolver().openOutputStream(data.getData(),"wt")) {
            out.write(Base64.decode(call.getString("content"),Base64.DEFAULT));
        } catch(Exception e) { call.reject("Could not save file."); return; }
        call.resolve();
    }

    @PluginMethod public void print(PluginCall call) {
        getActivity().runOnUiThread(()->{
            try {
                getActivity().getSystemService(PrintManager.class).print("Outlift",getBridge().getWebView().createPrintDocumentAdapter("Outlift"),null);
                call.resolve();
            } catch(RuntimeException e) {call.reject("Printing unavailable.");}
        });
    }
}
