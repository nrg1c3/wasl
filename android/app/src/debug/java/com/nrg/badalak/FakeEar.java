package com.nrg.badalak;

import android.content.Intent;
import android.media.AudioManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.RemoteException;
import android.speech.RecognitionService;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Log;

import java.util.ArrayList;
import java.util.Collections;

/** Test build only: a made-up speech service, so the emulator can check the whole path without a voice or Google. */
public class FakeEar extends RecognitionService {
    private final Handler h = new Handler(Looper.getMainLooper());
    private static Bundle b(String t) { Bundle b = new Bundle(); b.putStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION, new ArrayList<>(Collections.singletonList(t))); return b; }
    private interface Step { void run() throws RemoteException; }
    private void at(long ms, Step s) { h.postDelayed(() -> { try { s.run(); } catch (RemoteException e) { /* closed */ } }, ms); }
    /* what the phone's sounds are like at the moments Google's service would beep, and in the middle of listening */
    private void look(String at) {
        AudioManager a = getSystemService(AudioManager.class);
        Log.i("FakeEar", at + " media=" + a.isStreamMute(AudioManager.STREAM_MUSIC) + " ring=" + a.isStreamMute(AudioManager.STREAM_RING) + " note=" + a.isStreamMute(AudioManager.STREAM_NOTIFICATION)
                + " alarm=" + a.isStreamMute(AudioManager.STREAM_ALARM) + " call=" + a.isStreamMute(AudioManager.STREAM_VOICE_CALL) + " system=" + a.isStreamMute(AudioManager.STREAM_SYSTEM) + " mode=" + a.getRingerMode());
    }
    @Override protected void onStartListening(Intent i, Callback c) {
        String lang = String.valueOf(i.getStringExtra(RecognizerIntent.EXTRA_LANGUAGE));
        at(60, () -> look("open-beep"));
        if (lang.endsWith("HOLD")) return; // never gets ready
        at(100, () -> c.readyForSpeech(new Bundle()));
        at(300, () -> look("open-beep"));
        if (lang.endsWith("ERR")) { at(1200, () -> { look("middle"); c.error(SpeechRecognizer.ERROR_SPEECH_TIMEOUT); }); at(1300, () -> look("close-beep")); return; }
        at(300, c::beginningOfSpeech);
        at(400, () -> c.partialResults(b("أهلا")));
        at(1000, () -> { look("middle"); c.partialResults(b("أهلا بحضرتك")); });
        at(1500, () -> { look("middle"); c.partialResults(b("أهلا بحضرتك في الصيدلية")); });
        at(1700, c::endOfSpeech);
        at(1800, () -> look("close-beep"));
        at(2000, () -> { c.results(b("أهلا بحضرتك في الصيدلية")); });
    }
    @Override protected void onCancel(Callback c) { h.removeCallbacksAndMessages(null); }
    @Override protected void onStopListening(Callback c) { h.removeCallbacksAndMessages(null); }
}
