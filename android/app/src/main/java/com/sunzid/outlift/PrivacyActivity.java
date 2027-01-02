package com.sunzid.outlift;

import android.app.Activity;
import android.widget.TextView;

public class PrivacyActivity extends Activity {
    public void onCreate(android.os.Bundle state) {
        super.onCreate(state);
        TextView message = new TextView(this);
        message.setPadding(64,140,64,64);
        message.setTextSize(18);
        message.setText("Outlift · Step privacy\n\nHealth Connect is read only when you request today's comparison. This total is not imported, shared or included in backups.\n\nMotion totals and GPS distances stay on this device and in backups you export. No route coordinates are saved. Stop tracking from Progress or the notification. Revoke permissions in Android Settings.");
        setContentView(message);
    }
}
