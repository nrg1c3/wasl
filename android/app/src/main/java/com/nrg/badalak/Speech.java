package com.nrg.badalak;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ResolveInfo;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.speech.RecognitionListener;
import android.speech.RecognitionService;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** The phone's speech-to-text and voice, for bridge.js. Everything runs on the main thread. */
class Speech {
    interface Out { void send(JSONObject o); }

    private static final String GOOGLE = "com.google.android.googlequicksearchbox"; // what Chrome listens with
    private final Context c; private final Out out; private final Handler ui = new Handler(Looper.getMainLooper());
    private SpeechRecognizer rec; private int sid;
    private TextToSpeech tts; private boolean ready;
    private final List<Runnable> waiting = new ArrayList<>();

    final Beep beep;

    Speech(Context c, Out out) { this.c = c; this.out = out; beep = new Beep(c); }

    /* ---- listening ---- */

    private ComponentName service() {
        ComponentName any = null;
        for (ResolveInfo r : c.getPackageManager().queryIntentServices(new Intent(RecognitionService.SERVICE_INTERFACE), 0)) {
            ComponentName n = new ComponentName(r.serviceInfo.packageName, r.serviceInfo.name);
            if (c.getPackageName().equals(n.getPackageName())) return n; // the made-up one in the test build
            if (GOOGLE.equals(n.getPackageName())) any = n;
        }
        return any;
    }

    boolean canListen() { return service() != null || SpeechRecognizer.isRecognitionAvailable(c); }

    void listen(int id, String lang, boolean cont, boolean partial) { drop(); sid = id; begin(id, lang, cont, partial, 0); }

    private void begin(int id, String lang, boolean cont, boolean partial, int tries) {
        ComponentName s = service();
        final SpeechRecognizer r = s != null ? SpeechRecognizer.createSpeechRecognizer(c, s) : SpeechRecognizer.createSpeechRecognizer(c);
        rec = r;
        r.setRecognitionListener(new RecognitionListener() {
            private final long t0 = SystemClock.elapsedRealtime();
            private boolean heard;
            private boolean me() { return rec == r && sid == id; }
            @Override public void onReadyForSpeech(Bundle b) { if (me()) { beep.ready(); sr(id, "start", null); } }
            @Override public void onBeginningOfSpeech() { if (me()) sr(id, "speech", null); }
            @Override public void onRmsChanged(float v) { }
            @Override public void onBufferReceived(byte[] b) { }
            @Override public void onEndOfSpeech() { if (me()) beep.closing(); }
            @Override public void onEvent(int t, Bundle b) { }
            @Override public void onPartialResults(Bundle b) { if (me()) text(b, false); }
            @Override public void onResults(Bundle b) { if (me()) { text(b, true); close(null); } }
            @Override public void onError(int e) {
                if (!me()) return;
                // the service is still closing the listen before this one (busy, client, or 11 = disconnected): try again shortly
                boolean early = e == SpeechRecognizer.ERROR_RECOGNIZER_BUSY || ((e == SpeechRecognizer.ERROR_CLIENT || e == 11) && SystemClock.elapsedRealtime() - t0 < 1500);
                if (early && tries < 3 && !heard) { r.destroy(); rec = null; ui.postDelayed(() -> { if (sid == id && rec == null) begin(id, lang, cont, partial, tries + 1); }, 300); return; }
                close(name(e));
            }
            private void text(Bundle b, boolean fin) {
                ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION); if (l == null || l.isEmpty() || l.get(0) == null || l.get(0).trim().isEmpty()) return;
                heard = true; float[] f = b.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES);
                try { sr(id, "text", new JSONObject().put("t", l.get(0)).put("c", f != null && f.length > 0 ? Math.max(0, f[0]) : 0).put("f", fin)); } catch (JSONException e) { /* cannot happen */ }
            }
            private void close(String err) { drop(); try { sr(id, "end", new JSONObject().put("e", err == null ? "" : err)); } catch (JSONException e) { /* cannot happen */ } }
        });
        beep.opening();
        r.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, c.getPackageName())
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, partial)
                .putExtra("android.speech.extra.DICTATION_MODE", cont)); // as Chrome does: a pause does not end it at once
    }

    private static String name(int e) {
        switch (e) {
            case SpeechRecognizer.ERROR_AUDIO: return "audio-capture";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "not-allowed";
            case SpeechRecognizer.ERROR_NO_MATCH: case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "no-speech";
            case SpeechRecognizer.ERROR_CLIENT: case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: return "aborted";
            case 12: case 13: return "language-not-supported"; // ERROR_LANGUAGE_NOT_SUPPORTED / _UNAVAILABLE (Android 12+)
            default: return "network";
        }
    }

    void refused(int id) { sid = id; try { sr(id, "end", new JSONObject().put("e", "not-allowed")); } catch (JSONException e) { /* cannot happen */ } }
    void stopListen(int id) { if (id == sid && rec != null) { beep.closing(); rec.stopListening(); } }
    void abort(int id) { if (id == sid) drop(); }
    private void drop() { SpeechRecognizer r = rec; rec = null; sid = 0; if (r != null) { beep.closing(); try { r.cancel(); } catch (RuntimeException e) { /* already gone */ } r.destroy(); } }

    private void sr(int id, String k, JSONObject x) {
        try { JSONObject o = x == null ? new JSONObject() : x; out.send(o.put("ev", "sr").put("sid", id).put("k", k)); } catch (JSONException e) { /* cannot happen */ }
    }

    /* ---- speaking ---- */

    private void withTts(Runnable r) {
        if (ready) { r.run(); return; }
        waiting.add(r);
        if (tts != null) return;
        tts = new TextToSpeech(c, st -> ui.post(() -> {
            ready = st == TextToSpeech.SUCCESS;
            if (ready) tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String u) { said(u, "start"); }
                @Override public void onDone(String u) { said(u, "end"); }
                @Override public void onError(String u) { said(u, "error"); }
            });
            List<Runnable> l = new ArrayList<>(waiting); waiting.clear(); for (Runnable x : l) x.run();
        }));
    }

    private void said(String u, String k) { ui.post(() -> { if (!"start".equals(k)) beep.reading(tts != null && tts.isSpeaking()); try { out.send(new JSONObject().put("ev", "tts").put("uid", u).put("k", k)); } catch (JSONException e) { /* cannot happen */ } }); }

    void voices() {
        withTts(() -> {
            JSONArray l = new JSONArray();
            try { if (ready && tts.getVoices() != null) for (Voice v : tts.getVoices()) if (!v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) l.put(new JSONObject().put("n", v.getName()).put("l", v.getLocale().toLanguageTag())); out.send(new JSONObject().put("ev", "tts").put("k", "voices").put("v", l)); }
            catch (JSONException | RuntimeException e) { /* a voice engine that cannot list its voices: speak() still works by language */ }
        });
    }

    void speak(String uid, String text, String lang, String voice, float rate, float pitch) {
        withTts(() -> {
            if (!ready) { said(uid, "error"); return; }
            int ok = tts.setLanguage(Locale.forLanguageTag(lang));
            if (ok == TextToSpeech.LANG_MISSING_DATA || ok == TextToSpeech.LANG_NOT_SUPPORTED) { said(uid, "error"); return; }
            if (!voice.isEmpty() && tts.getVoices() != null) for (Voice v : tts.getVoices()) if (v.getName().equals(voice)) { tts.setVoice(v); break; }
            beep.reading(true);
            tts.setSpeechRate(rate); tts.setPitch(pitch);
            if (tts.speak(text, TextToSpeech.QUEUE_ADD, null, uid) != TextToSpeech.SUCCESS) said(uid, "error");
        });
    }

    void hush() { if (ready) tts.stop(); beep.reading(false); }
    void close() { drop(); beep.shown(false); if (tts != null) tts.shutdown(); }
}
