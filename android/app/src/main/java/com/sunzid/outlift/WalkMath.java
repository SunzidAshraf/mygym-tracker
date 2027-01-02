package com.sunzid.outlift;

final class WalkMath {
    static long limit(int minutes) {
        return (minutes == 30 || minutes == 120 || minutes == 240 ? minutes : 60) * 60000L;
    }

    static long cutoff(long end, long lastMovement) {
        return Math.min(end, lastMovement + 600000L);
    }

    // Sensor values are cumulative since boot. Never credit a pre-start total.
    static int delta(int previous, int value, long elapsedMs) {
        if (previous < 0 || value < previous || elapsedMs <= 0) return 0;
        int diff = value - previous;
        // Allow sensor batching, reject impossible jumps. Not a motion classifier.
        return diff <= 8 + elapsedMs * 0.0045 ? diff : 0;
    }

    static boolean walking(double metres, float accuracy, long ms, int steps) {
        return accuracy > 0 && accuracy <= 15 && ms >= 1000 && ms <= 45000
            && steps >= 3 && metres >= steps * 0.22 && metres >= Math.max(5, accuracy)
            && metres <= ms * 0.0035 && metres <= steps * 2.0;
    }
}
