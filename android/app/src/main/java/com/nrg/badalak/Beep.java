package com.nrg.badalak;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;

/**
 * The beep Google's speech service makes when it opens and closes the microphone. It plays on the media sound (seen on the
 * owner's phone, Sayvo #130/#131), so only the media sound is muted, only for the moment the microphone opens or closes.
 * Ringing, notifications, alarms and calls are never touched, nor a mute the user chose. The sound comes back by itself: after
 * the moment, when Badalak is about to speak, when it leaves the screen, and, if the app is killed inside that moment, by a
 * short alarm (and again when Badalak opens).
 */
class Beep {
    static final int OPEN_MAX = 2500, AFTER_READY = 500, CLOSE = 700, RESCUE = 6000;
    private static final int MEDIA = AudioManager.STREAM_MUSIC;
    private static final String KEY = "media";
    private final Context c;
    private final Handler h = new Handler(Looper.getMainLooper());
    private final Runnable back = this::back;
    private boolean shown, speaking, reading;

    Beep(Context c) { this.c = c.getApplicationContext(); restore(this.c); }

    /** Badalak on the screen or not: away from it nothing is muted. */
    void shown(boolean on) { shown = on; if (!on) back(); }
    /** Badalak's own sound from the page (its voice, the siren): never muted. */
    void own(boolean on) { speaking = on; if (on) back(); }
    /** The phone's own voice, used with no net. */
    void reading(boolean on) { reading = on; if (on) back(); }

    void opening() { mute(OPEN_MAX); }
    void ready() { if (mine(c)) later(AFTER_READY); }
    void closing() { mute(CLOSE); }

    private void mute(int ms) {
        if (!shown || speaking || reading) return;
        AudioManager am = c.getSystemService(AudioManager.class);
        if (am == null) return;
        if (!mine(c)) try {
            if (am.isStreamMute(MEDIA) || am.getStreamVolume(MEDIA) == 0) return; // the user's own choice
            sp(c).edit().putBoolean(KEY, true).commit(); // written first: if the app dies on the next line, the sound still comes back
            alarm(c, true);
            am.adjustStreamVolume(MEDIA, AudioManager.ADJUST_MUTE, 0);
        } catch (RuntimeException e) { back(); return; } // the phone does not allow it now: it beeps, and nothing else changes
        later(ms);
    }
    private void later(int ms) { h.removeCallbacks(back); h.postDelayed(back, ms); }
    void back() { h.removeCallbacks(back); restore(c); }

    private static SharedPreferences sp(Context c) { return c.getSharedPreferences("beep", Context.MODE_PRIVATE); }
    private static boolean mine(Context c) { return sp(c).getBoolean(KEY, false); }

    /** The media sound back, only if Badalak muted it. */
    static void restore(Context c) {
        if (!mine(c)) return;
        try { AudioManager am = c.getSystemService(AudioManager.class); if (am != null) am.adjustStreamVolume(MEDIA, AudioManager.ADJUST_UNMUTE, 0); }
        catch (RuntimeException e) { Log.w("Badalak", "media sound: " + e); return; } // still marked, so the alarm or the next opening tries again
        sp(c).edit().remove(KEY).commit();
        alarm(c, false);
    }

    private static void alarm(Context c, boolean on) {
        AlarmManager a = c.getSystemService(AlarmManager.class); if (a == null) return;
        PendingIntent p = PendingIntent.getBroadcast(c, 1, new Intent(c, Rescue.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (on) a.set(AlarmManager.ELAPSED_REALTIME, SystemClock.elapsedRealtime() + RESCUE, p); else a.cancel(p);
    }

    /** Runs when the app was killed while the media sound was muted. */
    public static class Rescue extends BroadcastReceiver { @Override public void onReceive(Context c, Intent i) { Log.i("Badalak", "beep rescue"); restore(c); } }
}
