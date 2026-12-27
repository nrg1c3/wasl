package com.nrg.badalak;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.drawable.Icon;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.text.InputType;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JsResult;
import android.webkit.MimeTypeMap;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import androidx.core.content.FileProvider;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/** Opens the live Badalak site full screen, and does for the page what Chrome does and Android's page view doesn't. */
public class MainActivity extends Activity {
    static final String HOST = "badalak.nrg-egypt.com", OLD_HOST = "wasl.nrg-egypt.com", ORIGIN = "https://" + HOST, BASE = ORIGIN + "/";
    private static final int PICK_FILE = 1, TAKE_PHOTO = 2, PICK_CONTACT = 3;
    private static final int PART = 384 * 1024; // divisible by 3, so the pieces are clean base64
    private static final long MAX_SHARE = 150_000_000L; // the page's own limit for a clip

    private final Handler ui = new Handler(Looper.getMainLooper());
    private FrameLayout root;
    private WebView web;
    private View noNet;
    private ConnectivityManager.NetworkCallback netBack; private int autoTries;
    private Speech speech;
    private JavaScriptReplyProxy page;

    private ValueCallback<Uri[]> fileCb;
    private Uri photoUri;
    private int contactId;
    private JavaScriptReplyProxy contactPage;

    private interface Got { void done(boolean ok); }
    private final List<Got> asking = new ArrayList<>();

    /* something shared to Badalak, waiting for the page to take it */
    private String shareText; private File shareFile; private String shareType;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        // a Deaf user holding the phone up in a conversation must not lose the screen (the page asks Chrome for the same)
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.ink));
        setContentView(root);
        fitBars();
        speech = new Speech(this, this::event);
        clean(new File(getCacheDir(), "out")); clean(new File(getCacheDir(), "in"));
        makeWeb();
        shortcuts();
        if (Build.VERSION.SDK_INT >= 33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        boolean old = (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (old || !take(getIntent())) web.loadUrl(BASE);
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); take(i); }

    @Override protected void onStart() { super.onStart(); speech.beep.shown(true); }
    @Override protected void onPause() { speech.beep.back(); super.onPause(); } // at once, not when the leaving animation ends
    @Override protected void onStop() { speech.beep.shown(false); super.onStop(); }

    @Override protected void onDestroy() {
        speech.close(); netOff();
        if (web != null) { root.removeView(web); web.destroy(); web = null; }
        super.onDestroy();
    }

    /** Keep the page clear of the status bar, the navigation bar and the keyboard. */
    @SuppressWarnings("deprecation")
    private void fitBars() {
        root.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets b = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(b.left, b.top, b.right, b.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            return in.consumeSystemWindowInsets();
        });
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
    }

    /* ---------------- the page ---------------- */

    private void makeWeb() {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.ink)); // same as the opening screen, so nothing white flashes
        root.addView(web, 0, new FrameLayout.LayoutParams(-1, -1));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); // Badalak's voice and the calls start by themselves
        s.setGeolocationEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportMultipleWindows(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setTextZoom(100); // Badalak has its own text size buttons
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.setDownloadListener((url, ua, cd, type, len) -> { if (url.startsWith("http")) open(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); });

        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) && WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            // only Badalak's own pages can talk to the phone through this
            Set<String> mine = Collections.singleton(ORIGIN);
            WebViewCompat.addWebMessageListener(web, "BadalakNative", mine, (v, msg, from, mainFrame, reply) -> {
                if (!mainFrame || !ORIGIN.equals(from.toString())) return;
                page = reply;
                try { JSONObject o = new JSONObject(String.valueOf(msg.getData())); call(o.optInt("id"), o.optString("m"), o.optJSONObject("a"), reply); }
                catch (JSONException e) { /* not ours */ }
            });
            String cfg = "{ sr: " + speech.canListen() + " }";
            WebViewCompat.addDocumentStartJavaScript(web, asset("bridge.js").replaceFirst("/\\*CFG\\*/.*?/\\*CFG\\*/", cfg), mine);
        } else new AlertDialog.Builder(this).setMessage(R.string.old_webview).setPositiveButton(R.string.ok, null).show(); // the page opens, but hears nothing until the page view is updated
    }

    private class Client extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (mine(u)) return false;
            if (!r.isForMainFrame()) return !"https".equals(u.getScheme());
            outside(u);
            return true;
        }
        @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) showNoNet(); }
        @Override public void onPageStarted(WebView v, String url, Bitmap icon) { speech.beep.own(false); } // the old page's sounds ended with it
        @Override public void onPageFinished(WebView v, String url) {
            if (mine(Uri.parse(url)) && hasShare()) v.evaluateJavascript("window.__bdlk&&__bdlk.takeShare()", null);
        }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            speech.beep.own(false); root.removeView(v); v.destroy(); makeWeb(); web.loadUrl(BASE); // the phone took the memory back: open again
            return true;
        }
    }

    private static boolean mine(Uri u) { return "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && (u.getPort() == -1 || u.getPort() == 443) && u.getUserInfo() == null; }

    /** WhatsApp, maps, dialer, SMS, mail: the phone's own app. */
    private void outside(Uri u) {
        String s = String.valueOf(u.getScheme());
        switch (s) {
            case "tel": open(new Intent(Intent.ACTION_DIAL, u)); break; // the number is written, the user presses call
            case "sms": case "smsto": case "mailto": open(new Intent(Intent.ACTION_SENDTO, u)); break;
            case "https": case "http": case "geo": open(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); break;
            default: // nothing else leaves the app
        }
    }

    private boolean open(Intent i) {
        try { startActivity(i); return true; }
        catch (ActivityNotFoundException | SecurityException e) { Toast.makeText(this, R.string.no_app, Toast.LENGTH_LONG).show(); return false; }
    }

    private class Chrome extends WebChromeClient {
        @Override public void onPermissionRequest(PermissionRequest r) {
            if (!ORIGIN.equals(trim(r.getOrigin().toString()))) { r.deny(); return; }
            List<String> need = new ArrayList<>(), give = new ArrayList<>();
            for (String x : r.getResources()) {
                if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(x)) { need.add(Manifest.permission.RECORD_AUDIO); give.add(x); }
                if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(x)) { need.add(Manifest.permission.CAMERA); give.add(x); }
            }
            if (give.isEmpty()) { r.deny(); return; }
            allow(need, ok -> { if (ok) r.grant(give.toArray(new String[0])); else r.deny(); });
        }
        @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
            if (!ORIGIN.equals(trim(origin))) { cb.invoke(origin, false, false); return; }
            allow(Arrays.asList(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION),
                    ok -> cb.invoke(origin, has(Manifest.permission.ACCESS_COARSE_LOCATION) || has(Manifest.permission.ACCESS_FINE_LOCATION), false));
        }
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (fileCb != null) fileCb.onReceiveValue(null);
            fileCb = cb;
            if (p.isCaptureEnabled()) { allow(Collections.singletonList(Manifest.permission.CAMERA), ok -> { if (ok) photo(); else filesDone(null); }); return true; }
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE);
            String[] types = types(p.getAcceptTypes());
            i.setType(types.length == 1 ? types[0] : "*/*");
            if (types.length > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, types);
            try { startActivityForResult(i, PICK_FILE); } catch (ActivityNotFoundException e) { filesDone(null); }
            return true;
        }
        @Override public boolean onJsAlert(WebView v, String url, String msg, JsResult r) { say(msg, r, false); return true; }
        @Override public boolean onJsConfirm(WebView v, String url, String msg, JsResult r) { say(msg, r, true); return true; }
        private void say(String msg, JsResult r, boolean two) {
            AlertDialog.Builder b = new AlertDialog.Builder(MainActivity.this).setMessage(msg)
                    .setPositiveButton(R.string.ok, (d, w) -> r.confirm()).setOnCancelListener(d -> r.cancel());
            if (two) b.setNegativeButton(R.string.cancel, (d, w) -> r.cancel());
            b.show();
        }
    }

    private static String trim(String o) { return o.endsWith("/") ? o.substring(0, o.length() - 1) : o; }

    /** «audio/*,.ogg,.opus» -> real type names for the phone's file picker. */
    private static String[] types(String[] accept) {
        Set<String> out = new LinkedHashSet<>();
        for (String group : accept) for (String a : group.split(",")) {
            a = a.trim().toLowerCase();
            if (a.startsWith(".")) a = MimeTypeMap.getSingleton().getMimeTypeFromExtension(a.substring(1));
            if (a != null && a.contains("/")) out.add(a);
        }
        if (out.contains("audio/*")) out.add("application/ogg"); // how some phones name WhatsApp voice notes
        if (out.isEmpty()) out.add("*/*");
        return out.toArray(new String[0]);
    }

    private void photo() {
        try {
            File f = new File(dir("out"), "photo-" + System.currentTimeMillis() + ".jpg");
            photoUri = FileProvider.getUriForFile(this, getPackageName() + ".files", f);
            Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, photoUri)
                    .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("", photoUri));
            startActivityForResult(i, TAKE_PHOTO);
        } catch (ActivityNotFoundException | SecurityException e) { Toast.makeText(this, R.string.no_app, Toast.LENGTH_LONG).show(); filesDone(null); }
    }

    private void filesDone(Uri[] u) { ValueCallback<Uri[]> cb = fileCb; fileCb = null; if (cb != null) cb.onReceiveValue(u); }

    @Override protected void onActivityResult(int req, int res, Intent d) {
        super.onActivityResult(req, res, d);
        if (req == PICK_FILE) filesDone(res == RESULT_OK && d != null && d.getData() != null ? new Uri[]{d.getData()} : null);
        else if (req == TAKE_PHOTO) filesDone(res == RESULT_OK && photoUri != null ? new Uri[]{photoUri} : null);
        else if (req == PICK_CONTACT) contactDone(res == RESULT_OK && d != null ? d.getData() : null);
    }

    /* ---------------- permissions, asked when the page needs them ---------------- */

    private boolean has(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }

    void allow(List<String> perms, Got g) {
        List<String> miss = new ArrayList<>();
        for (String p : perms) if (!has(p)) miss.add(p);
        if (miss.isEmpty()) { g.done(true); return; }
        asking.add(g);
        requestPermissions(miss.toArray(new String[0]), 100 + asking.size() - 1);
    }

    @Override public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        int i = code - 100;
        if (i < 0 || i >= asking.size() || asking.get(i) == null) return;
        Got g = asking.get(i); asking.set(i, null);
        boolean ok = res.length > 0;
        for (int k = 0; k < res.length; k++) if (res[k] != PackageManager.PERMISSION_GRANTED) {
            ok = false;
            // refused for good: Android will not ask again, so show the way in
            boolean mic = Manifest.permission.RECORD_AUDIO.equals(perms[k]), cam = Manifest.permission.CAMERA.equals(perms[k]);
            if ((mic || cam) && !shouldShowRequestPermissionRationale(perms[k])) toSettings(mic ? R.string.mic_off : R.string.cam_off);
        }
        g.done(ok);
    }

    private void toSettings(int msg) {
        new AlertDialog.Builder(this).setMessage(msg).setNegativeButton(R.string.cancel, null)
                .setPositiveButton(R.string.open_settings, (d, w) -> open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null)))).show();
    }

    /* ---------------- what the page asks the phone to do (bridge.js) ---------------- */

    private void call(int id, String m, JSONObject a, JavaScriptReplyProxy to) throws JSONException {
        if (a == null) a = new JSONObject();
        switch (m) {
            case "srStart": {
                final int sid = a.getInt("sid"); final String lang = a.optString("lang"); final boolean cont = a.optBoolean("cont"), part = a.optBoolean("partial");
                allow(Collections.singletonList(Manifest.permission.RECORD_AUDIO), ok -> { if (ok) speech.listen(sid, lang, cont, part); else speech.refused(sid); });
                break;
            }
            case "srStop": speech.stopListen(a.getInt("sid")); break;
            case "srAbort": speech.abort(a.getInt("sid")); break;
            case "own": speech.beep.own(a.optBoolean("on")); break;
            case "ttsInit": speech.voices(); break;
            case "ttsSpeak": speech.speak(a.getString("uid"), a.optString("text"), a.optString("lang"), a.optString("voice"), (float) a.optDouble("rate", 1), (float) a.optDouble("pitch", 1)); break;
            case "ttsStop": speech.hush(); break;
            case "share": reply(to, id, null, shareOut(a) ? null : "AbortError"); break;
            case "file": fileOut(a); break;
            case "contact": pickContact(id, to); break;
            case "clipRead": {
                ClipData c = clip().getPrimaryClip();
                reply(to, id, c != null && c.getItemCount() > 0 ? String.valueOf(c.getItemAt(0).coerceToText(this)) : "", null);
                break;
            }
            case "clipWrite": clip().setPrimaryClip(ClipData.newPlainText("", a.optString("text"))); reply(to, id, null, null); break;
            case "shareMeta": reply(to, id, shareMeta(), null); break;
            case "sharePart": reply(to, id, sharePart(a.optLong("off")), null); break;
            case "shareDone": shareClear(); break;
            case "exit": exit(); break;
            default:
        }
    }

    private void reply(JavaScriptReplyProxy to, int id, Object v, String err) {
        try { JSONObject o = new JSONObject().put("id", id); if (err != null) o.put("err", err); else o.put("v", v == null ? JSONObject.NULL : v); to.postMessage(o.toString()); }
        catch (JSONException | IllegalStateException e) { /* the page has gone */ }
    }

    private void event(JSONObject o) { if (page != null && web != null) try { page.postMessage(o.toString()); } catch (IllegalStateException e) { /* the page has gone */ } }

    private ClipboardManager clip() { return (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE); }

    private File dir(String n) { File d = new File(getCacheDir(), n); d.mkdirs(); return d; }
    private static void clean(File d) { File[] l = d.listFiles(); if (l != null) for (File f : l) f.delete(); }

    private Uri keep(JSONObject a) throws IOException {
        String name = a.optString("name").replaceAll("[^\\p{L}\\p{N}._ -]", "_"); if (name.isEmpty() || name.startsWith(".")) name = "badalak";
        File f = new File(dir("out"), name);
        try (OutputStream o = new FileOutputStream(f)) { o.write(Base64.decode(a.optString("data"), Base64.DEFAULT)); }
        return FileProvider.getUriForFile(this, getPackageName() + ".files", f);
    }

    private boolean shareOut(JSONObject a) {
        Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain");
        if (!a.optString("text").isEmpty()) i.putExtra(Intent.EXTRA_TEXT, a.optString("text"));
        if (!a.optString("title").isEmpty()) i.putExtra(Intent.EXTRA_SUBJECT, a.optString("title"));
        if (!a.optString("name").isEmpty()) try {
            Uri u = keep(a); i.setType(a.optString("type").isEmpty() ? "*/*" : a.optString("type")).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION); i.setClipData(ClipData.newRawUri("", u));
        } catch (IOException e) { return false; }
        return open(Intent.createChooser(i, null));
    }

    /** A file the page made: a calendar reminder opens in the calendar; anything else goes to the share sheet, where it can be saved. */
    private void fileOut(JSONObject a) throws JSONException {
        if ("text/calendar".equals(a.optString("type"))) try {
            Uri u = keep(a);
            startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(u, "text/calendar").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)); return;
        } catch (IOException | ActivityNotFoundException e) { /* no calendar takes it: share it */ }
        shareOut(a);
    }

    private void pickContact(int id, JavaScriptReplyProxy to) {
        if (contactPage != null) reply(contactPage, contactId, new JSONArray(), null);
        contactId = id; contactPage = to;
        // the phone's own list, one number: Badalak never gets permission to read the contacts
        try { startActivityForResult(new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI), PICK_CONTACT); }
        catch (ActivityNotFoundException e) { contactPage = null; reply(to, id, null, "NotSupportedError"); }
    }

    private void contactDone(Uri u) {
        JavaScriptReplyProxy to = contactPage; contactPage = null; if (to == null) return;
        JSONArray out = new JSONArray();
        if (u != null) try (Cursor c = getContentResolver().query(u, new String[]{ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER}, null, null, null)) {
            if (c != null && c.moveToFirst()) out.put(new JSONObject().put("name", new JSONArray().put(c.isNull(0) ? "" : c.getString(0))).put("tel", new JSONArray().put(c.isNull(1) ? "" : c.getString(1))));
        } catch (JSONException | SecurityException e) { /* empty */ }
        reply(to, contactId, out, null);
    }

    /* ---------------- coming in: the icon, a long press on it, a link, something shared ---------------- */

    /** true when this opened something by itself. */
    private boolean take(Intent i) {
        String go = i.getStringExtra("go");
        if ("_link".equals(go)) { if (web.getUrl() == null) web.loadUrl(BASE); ui.postDelayed(this::copiedLink, 400); return true; } // the clipboard is only readable once the window is in front
        if (go != null && go.matches("[a-z]{1,12}")) { web.loadUrl(BASE + "?go=" + go); return true; }
        if (Intent.ACTION_VIEW.equals(i.getAction())) { String l = link(i.getDataString()); if (l != null) { web.loadUrl(l); return true; } return false; }
        if (Intent.ACTION_SEND.equals(i.getAction())) { shareIn(i); return true; }
        return false;
    }

    /** Badalak's link inside a text, or null. The old address goes to the new one. */
    static String link(String t) {
        if (t == null) return null;
        for (String w : t.trim().split("\\s+")) {
            Uri u = Uri.parse(w);
            if (OLD_HOST.equals(u.getHost()) && "https".equals(u.getScheme()) && u.getUserInfo() == null && u.getPort() == -1) u = u.buildUpon().authority(HOST).build();
            if (mine(u)) return u.toString();
        }
        return null;
    }

    private void copiedLink() {
        ClipData c = clip().getPrimaryClip();
        String l = link(c != null && c.getItemCount() > 0 ? String.valueOf(c.getItemAt(0).coerceToText(this)) : null);
        if (l != null) { openLink(l); return; }
        EditText e = new EditText(this);
        e.setHint(R.string.link_hint); e.setSingleLine(true); e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        FrameLayout box = new FrameLayout(this); int p = px(20); box.setPadding(p, px(8), p, 0); box.addView(e);
        new AlertDialog.Builder(this).setTitle(R.string.link_title).setView(box).setNegativeButton(R.string.cancel, null)
                .setPositiveButton(R.string.link_open, (d, w) -> { String x = link(e.getText().toString()); if (x != null) openLink(x); else Toast.makeText(this, R.string.link_bad, Toast.LENGTH_LONG).show(); }).show();
    }

    private void openLink(String l) { web.loadUrl(l); Toast.makeText(this, R.string.link_done, Toast.LENGTH_LONG).show(); }

    private int px(int dp) { return Math.round(dp * getResources().getDisplayMetrics().density); }

    @SuppressWarnings("deprecation")
    private void shareIn(Intent i) {
        String text = i.getStringExtra(Intent.EXTRA_TEXT), l = link(text);
        Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
        if (l != null && u == null) { web.loadUrl(l); return; }
        shareClear();
        if (u == null) { shareText = text == null ? "" : text; web.loadUrl(BASE); return; }
        // only what another app lends: never a path inside Badalak's own storage
        if (!ContentResolver.SCHEME_CONTENT.equals(u.getScheme()) || (!BuildConfig.DEBUG && (getPackageName() + ".files").equals(u.getAuthority()))) { web.loadUrl(BASE); return; }
        String type = getContentResolver().getType(u); if (type == null || type.equals("application/octet-stream")) type = i.getType(); if (type == null) type = "audio/ogg";
        final String t = "application/ogg".equals(type) ? "audio/ogg" : type;
        new Thread(() -> {
            File f = new File(dir("in"), "shared"); boolean big = false, bad = false;
            try (InputStream in = getContentResolver().openInputStream(u); OutputStream out = new FileOutputStream(f)) {
                byte[] b = new byte[65536]; long n = 0; int k;
                while ((k = in.read(b)) > 0) { n += k; if (n > MAX_SHARE) { big = true; break; } out.write(b, 0, k); }
            } catch (IOException | RuntimeException e) { bad = true; }
            final boolean large = big, no = big || bad;
            ui.post(() -> {
                if (web == null) return;
                if (no) { f.delete(); if (large) Toast.makeText(this, R.string.too_big, Toast.LENGTH_LONG).show(); }
                else { shareText = text == null ? "" : text; shareFile = f; shareType = t; }
                web.loadUrl(BASE);
            });
        }).start();
    }

    private boolean hasShare() { return shareText != null || shareFile != null; }
    private void shareClear() { if (shareFile != null) shareFile.delete(); shareFile = null; shareText = null; shareType = null; }
    private Object shareMeta() throws JSONException {
        if (!hasShare()) return null;
        return new JSONObject().put("text", shareText == null ? "" : shareText).put("size", shareFile == null ? 0 : shareFile.length()).put("type", shareType == null ? "" : shareType);
    }
    private String sharePart(long off) {
        if (shareFile == null) return "";
        try (RandomAccessFile r = new RandomAccessFile(shareFile, "r")) {
            r.seek(off); byte[] b = new byte[(int) Math.min(PART, Math.max(0, r.length() - off))]; r.readFully(b);
            return Base64.encodeToString(b, Base64.NO_WRAP);
        } catch (IOException e) { return ""; }
    }

    private void shortcuts() {
        ShortcutManager m = getSystemService(ShortcutManager.class); if (m == null) return;
        String[] id = {"sos", "free", "write", "_link"}; int[] name = {R.string.sc_sos, R.string.sc_free, R.string.sc_write, R.string.sc_link};
        List<ShortcutInfo> l = new ArrayList<>();
        for (int i = 0; i < id.length; i++) l.add(new ShortcutInfo.Builder(this, id[i]).setShortLabel(getString(name[i])).setRank(i).setIcon(Icon.createWithResource(this, R.mipmap.ic_launcher))
                .setIntent(new Intent(Intent.ACTION_MAIN, null, this, MainActivity.class).putExtra("go", id[i])).build());
        try { m.setDynamicShortcuts(l); } catch (IllegalStateException | IllegalArgumentException e) { /* some home screens allow fewer */ }
    }

    /* ---------------- back, leaving, no net ---------------- */

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { back(); }

    /** The page keeps a spare history entry and asks before leaving; from its first entry, back leaves Badalak. */
    private void back() {
        if (web == null || noNet != null) { finish(); return; }
        final boolean[] did = {false};
        ui.postDelayed(() -> { if (!did[0]) { did[0] = true; step(false); } }, 1500); // the page is stuck
        web.evaluateJavascript("!!(history.state&&history.state.wasl===0)", v -> { if (!did[0]) { did[0] = true; step("true".equals(v)); } });
    }
    private void step(boolean first) { if (web == null) return; if (!first && web.canGoBack()) web.goBack(); else exit(); }

    /** Let the page see that it is closing (it stops receiving calls and tells the server), then close. */
    private void exit() { if (web != null) web.loadUrl("about:blank"); ui.postDelayed(this::finishAndRemoveTask, 500); }

    private void showNoNet() {
        if (noNet != null) return;
        LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); l.setGravity(Gravity.CENTER); l.setBackgroundColor(getColor(R.color.ink)); l.setPadding(px(28), px(28), px(28), px(28));
        TextView icon = new TextView(this); icon.setText("📶"); icon.setTextSize(56); icon.setGravity(Gravity.CENTER); l.addView(icon);
        TextView t = new TextView(this); t.setText(R.string.no_net); t.setTextColor(Color.WHITE); t.setTextSize(22); t.setGravity(Gravity.CENTER); t.setPadding(0, px(16), 0, px(24)); l.addView(t);
        Button b = new Button(this); b.setText("🔄 " + getString(R.string.retry)); b.setTextSize(20); b.setAllCaps(false); b.setMinHeight(px(60)); b.setPadding(px(28), 0, px(28), 0);
        b.setOnClickListener(v -> again()); l.addView(b);
        noNet = l; root.addView(l, new FrameLayout.LayoutParams(-1, -1));
        // and by itself when the net comes back
        ConnectivityManager cm = getSystemService(ConnectivityManager.class);
        netBack = new ConnectivityManager.NetworkCallback() {
            @Override public void onCapabilitiesChanged(Network n, NetworkCapabilities c) { if (c.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)) ui.post(() -> { if (noNet != null && ++autoTries <= 3) again(); }); }
        };
        cm.registerDefaultNetworkCallback(netBack);
    }
    private void again() { if (noNet != null) root.removeView(noNet); noNet = null; netOff(); if (web != null) web.loadUrl(BASE); }
    private void netOff() { if (netBack != null) { getSystemService(ConnectivityManager.class).unregisterNetworkCallback(netBack); netBack = null; } }

    private String asset(String n) {
        try (InputStream in = getAssets().open(n)) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[8192]; int k; while ((k = in.read(b)) > 0) o.write(b, 0, k); return new String(o.toByteArray(), StandardCharsets.UTF_8); }
        catch (IOException e) { throw new IllegalStateException(e); }
    }
}
