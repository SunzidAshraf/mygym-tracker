package com.sunzid.outlift;
import org.junit.Test;
import static org.junit.Assert.*;

public class WalkMathTest {
    @Test public void timeoutCannotExceedSessionLimit() {
        assertEquals(3600000,WalkMath.limit(9999));
        assertEquals(1800000,WalkMath.limit(30));
        assertEquals(14400000,WalkMath.limit(240));
        assertEquals(610000,WalkMath.cutoff(3600000,10000));
        assertEquals(3600000,WalkMath.cutoff(3600000,3580000));
    }
    @Test public void rejectsImplausibleMotion() {
        assertFalse(WalkMath.walking(6,4,10000,40));
        assertEquals(0,WalkMath.delta(0,60,10000));
    }
    @Test public void rejectsBaselineDuplicatesAndReset() {
        assertEquals(0,WalkMath.delta(-1,9213,1000));
        assertEquals(0,WalkMath.delta(9213,9213,1000));
        assertEquals(0,WalkMath.delta(9213,15,1000));
        assertEquals(0,WalkMath.delta(10,12,-500));
    }
    @Test public void acceptsBatchesAndRejectsJumps() {
        assertEquals(25,WalkMath.delta(500,525,12000));
        assertEquals(0,WalkMath.delta(1,500,1000));
        int total=0;
        for(int i=0;i<10000;i+=20)total+=WalkMath.delta(i,i+20,10000);
        assertEquals(10000,total);
    }
    @Test public void gpsRequiresMovementAndSteps() {
        assertTrue(WalkMath.walking(14,4,10000,20));
        assertFalse(WalkMath.walking(14,4,10000,0));
        assertFalse(WalkMath.walking(14,40,10000,20));
        assertFalse(WalkMath.walking(2,4,10000,20));
        assertFalse(WalkMath.walking(150,4,10000,20));
        assertFalse(WalkMath.walking(14,4,120000,20));
    }
}
