package com.sunzid.outlift;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle state) {
        registerPlugin(WalkingPlugin.class);
        super.onCreate(state);
    }
}
