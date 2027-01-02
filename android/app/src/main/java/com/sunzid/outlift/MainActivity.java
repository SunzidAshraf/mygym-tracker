package com.sunzid.outlift;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    static volatile boolean visible;
    @Override public void onResume() {
        super.onResume();
        visible = true;
        StepsWidget.refresh(this);
    }
    @Override public void onPause() {
        visible = false;
        super.onPause();
    }
    @Override public void onCreate(android.os.Bundle state) {
        registerPlugin(WalkingPlugin.class);
        super.onCreate(state);
    }
}
