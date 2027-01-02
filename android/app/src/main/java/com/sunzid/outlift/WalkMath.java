package com.sunzid.outlift;

final class WalkMath {
    // Sensor values are cumulative since boot. Never credit a pre-start total.
    static int delta(int previous, int value, long elapsedMs) {
        if (previous < 0 || value < previous || elapsedMs <= 0) return 0;
        int diff = value - previous;
        // Allow sensor batching, reject impossible jumps. Not a motion classifier.
        return diff <= 12 + elapsedMs * 0.005 ? diff : 0;
    }

    static boolean walking(double metres, float accuracy, long ms, int steps) {
        return accuracy > 0 && accuracy <= 15 && ms >= 1000 && ms <= 45000
            && steps >= 3 && metres >= Math.max(5, accuracy)
            && metres <= ms * 0.0035 && metres <= steps * 2.0;
    }
}
