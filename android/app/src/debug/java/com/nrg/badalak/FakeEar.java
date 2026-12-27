package com.nrg.badalak;

import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.RemoteException;
import android.speech.RecognitionService;
import android.speech.SpeechRecognizer;

import java.util.ArrayList;
import java.util.Collections;

/** Test build only: a made-up speech service, so the emulator can check the whole path without a voice or Google. */
public class FakeEar extends RecognitionService {
    private final Handler h = new Handler(Looper.getMainLooper());
    private static Bundle b(String t) { Bundle b = new Bundle(); b.putStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION, new ArrayList<>(Collections.singletonList(t))); return b; }
    private interface Step { void run() throws RemoteException; }
    private void at(long ms, Step s) { h.postDelayed(() -> { try { s.run(); } catch (RemoteException e) { /* closed */ } }, ms); }
    @Override protected void onStartListening(Intent i, Callback c) {
        at(100, () -> c.readyForSpeech(new Bundle()));
        at(300, c::beginningOfSpeech);
        at(600, () -> c.partialResults(b("أهلا")));
        at(1000, () -> c.partialResults(b("أهلا بحضرتك")));
        at(1500, () -> c.partialResults(b("أهلا بحضرتك في الصيدلية")));
        at(2000, () -> c.results(b("أهلا بحضرتك في الصيدلية")));
    }
    @Override protected void onCancel(Callback c) { h.removeCallbacksAndMessages(null); }
    @Override protected void onStopListening(Callback c) { h.removeCallbacksAndMessages(null); }
}
