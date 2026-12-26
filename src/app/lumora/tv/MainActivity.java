package app.lumora.tv;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.content.res.Configuration;
import android.graphics.*;
import android.media.AudioManager;
import android.net.Uri;
import android.net.VpnService;
import android.net.wifi.WifiManager;
import android.os.*;
import android.view.*;
import android.view.inputmethod.InputMethodManager;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputConnection;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

public class MainActivity extends Activity implements TvServer.Host {
    static final String PAGE = "file:///android_asset/www/index.html";
    static final int R_VPN = 1, R_FILE = 2, R_CAM = 3;
    FrameLayout root; WebView ui, site; View custom; WebChromeClient.CustomViewCallback customCb;
    NativePlayer np; Net net; AdFilter filter; TvServer server; WifiManager.MulticastLock lock;
    volatile boolean tv, typing, live; volatile String siteMode = "hidden", siteHost = ""; int siteTop;
    final List<String> media = Collections.synchronizedList(new ArrayList<String>());
    final Map<String, SynchronousQueue<String>> waits = new ConcurrentHashMap<String, SynchronousQueue<String>>();
    ValueCallback<Uri[]> fileCb; PermissionRequest camReq; File store; String pendingUrl;

    static synchronized AdFilter loadFilter(Context c) {
        if (DnsVpnService.filter != null) return DnsVpnService.filter;
        AdFilter f = new AdFilter(); int n = 0;
        try { File u = new File(c.getFilesDir(), "hosts.txt"); if (u.exists()) n = f.load(new FileInputStream(u)); } catch (IOException e) { }
        if (n == 0) try { f.load(new java.util.zip.GZIPInputStream(c.getAssets().open("hosts.bin"))); } catch (IOException e) { }
        DnsVpnService.filter = f;
        return f;
    }

    boolean det, sure; String sup = "auto";
    String readStore(String k) { try { ByteArrayOutputStream o = new ByteArrayOutputStream(); Net.copy(new FileInputStream(new File(store, Net.hash(k))), o); return o.toString("UTF-8"); } catch (IOException e) { return null; } }
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        UiModeManager um = (UiModeManager) getSystemService(UI_MODE_SERVICE); PackageManager pm = getPackageManager();
        store = new File(getFilesDir(), "store"); store.mkdirs();
        // Type d'appareil : reconnu tout seul ; sure = l'appareil se declare clairement TV (sinon une box peut se dire telephone)
        sure = um.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION || pm.hasSystemFeature("android.software.leanback") || !pm.hasSystemFeature("android.hardware.touchscreen");
        det = sure; sup = readStore("support"); if (!"tv".equals(sup) && !"tel".equals(sup)) sup = "auto";
        tv = "tv".equals(sup) || ("auto".equals(sup) && det);
        if (tv) { getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN); setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE); }
        else setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        if (Build.VERSION.SDK_INT < 26) try { InputStream c = getAssets().open("racines.pem"); Net.ssl = Tls.with(c); c.close(); } catch (Exception e) { }
        net = new Net(new File(getCacheDir(), "net"), new File(getFilesDir(), "sources"));
        filter = new AdFilter();
        new Thread() { @Override public void run() { AdFilter old = filter; AdFilter f = loadFilter(MainActivity.this); f.on = old.on; f.rules(rulesA, rulesB); filter = f; updateLists(false); } }.start();
        root = new FrameLayout(this); root.setBackgroundColor(0xFF0B0D14); setContentView(root);
        np = new NativePlayer(this, root);
        ui = new TvWebView(this); setupUi(); root.addView(ui, new FrameLayout.LayoutParams(-1, -1));
        pendingUrl = shared(getIntent());
        ui.loadUrl(PAGE);
        ui.requestFocus();
    }
    List<String> rulesA = new ArrayList<String>(), rulesB = new ArrayList<String>();

    // ---------- interface ----------
    void setupUi() {
        WebSettings s = ui.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(true);
        s.setAllowUniversalAccessFromFileURLs(true); // uniquement pour la page interne : elle seule est chargee ici
        s.setMediaPlaybackRequiresUserGesture(false); s.setTextZoom(100); s.setSupportZoom(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        ui.setBackgroundColor(0); ui.setOverScrollMode(View.OVER_SCROLL_NEVER);
        ui.setVerticalScrollBarEnabled(false); ui.setHorizontalScrollBarEnabled(false); ui.setHapticFeedbackEnabled(false);
        ui.setOnLongClickListener(new View.OnLongClickListener() { @Override public boolean onLongClick(View v) { return !typing; } });
        ui.addJavascriptInterface(new Bridge(), "LumoraNative");
        ui.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, String u) { return !u.startsWith("file:///android_asset/www/"); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                return "lumora.local".equals(u.getHost()) ? local(u) : viaNet(r);
            }
            @Override public void onReceivedSslError(WebView v, SslErrorHandler h, android.net.http.SslError e) { h.cancel(); untrusted(e); }
            @Override public void onPageFinished(WebView v, String u) { live = true; if (pendingUrl != null) { js("onShared(" + Net.q(pendingUrl) + ")"); pendingUrl = null; } }
        });
        ui.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null); fileCb = cb;
                try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE), R_FILE); }
                catch (ActivityNotFoundException e) { fileCb = null; cb.onReceiveValue(null); js("toast('Aucun gestionnaire de fichiers sur cet appareil')"); }
                return true;
            }
            @Override public void onPermissionRequest(final PermissionRequest r) {
                if (!Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) { r.deny(); return; }
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                else { camReq = r; requestPermissions(new String[]{Manifest.permission.CAMERA}, R_CAM); }
            }
        });
    }
    void js(final String code) { ui.post(new Runnable() { @Override public void run() { try { ui.evaluateJavascript(code, null); } catch (Exception e) { } } }); }
    void cb(String id, String json) { js("L_cb(" + Net.q(id) + "," + json + ")"); }

    /** Flux ouvert seulement a la premiere lecture, pour ne jamais bloquer le chargement des images. */
    static class Lazy extends InputStream {
        final Callable<InputStream> src; InputStream in;
        Lazy(Callable<InputStream> s) { src = s; }
        InputStream in() throws IOException { if (in == null) try { in = src.call(); } catch (Exception e) { in = new ByteArrayInputStream(("{\"status\":0,\"error\":" + Net.q(String.valueOf(e.getMessage())) + "}\n").getBytes("UTF-8")); } return in; }
        @Override public int read() throws IOException { return in().read(); }
        @Override public int read(byte[] b, int o, int n) throws IOException { return in().read(b, o, n); }
        @Override public void close() throws IOException { if (in != null) in.close(); }
    }
    static double num(String s, double d) { try { return Double.parseDouble(s); } catch (Exception e) { return d; } }
    static Map<String, String> map(String json) {
        Map<String, String> m = new TreeMap<String, String>();
        if (json != null) try { JSONObject o = new JSONObject(json); Iterator<String> k = o.keys(); while (k.hasNext()) { String n = k.next(); m.put(n, o.getString(n)); } } catch (JSONException e) { }
        return m;
    }
    /** Premiere ligne = etat en JSON, puis le corps. */
    WebResourceResponse local(final Uri u) {
        Lazy z = new Lazy(new Callable<InputStream>() { @Override public InputStream call() throws Exception {
            String url = u.getQueryParameter("u"); double c = num(u.getQueryParameter("c"), 0); Map<String, String> h = map(u.getQueryParameter("h")); String k = u.getQueryParameter("k");
            if (u.getPath().equals("/epg")) {
                Net.Res r = net.fetch(url, h, null, c, k);
                if (r.status != 200) return head(r, new ByteArrayInputStream(new byte[0]));
                File t = File.createTempFile("epg", ".json", getCacheDir());
                try { Writer w = new BufferedWriter(new OutputStreamWriter(new FileOutputStream(t), "UTF-8"), 65536);
                    try { Xmltv.convert(r.in, (long) num(u.getQueryParameter("f"), 0), (long) num(u.getQueryParameter("t"), 9e12), u.getQueryParameter("ch"), w); } finally { w.close(); }
                    return head(r, new BufferedInputStream(new FileInputStream(t))); // le fichier reste lisible apres suppression
                } finally { t.delete(); }
            }
            if (u.getPath().equals("/probe")) {
                Net.Res r = Net.open(url, h, null, 12000); byte[] b = Net.head(r.in, 2048);
                new Thread(new Closer(r.in)).start();
                return head(r, new ByteArrayInputStream(Net.b64(b).getBytes("UTF-8")));
            }
            Net.Res r = net.fetch(url, h, u.getQueryParameter("b"), c, k);
            return head(r, r.in);
        } });
        Map<String, String> hd = new HashMap<String, String>(); hd.put("Access-Control-Allow-Origin", "*"); hd.put("Cache-Control", "no-store");
        return new WebResourceResponse("text/plain", "utf-8", 200, "OK", hd, z);
    }
    static class Closer implements Runnable { final InputStream i; Closer(InputStream x) { i = x; } @Override public void run() { try { i.close(); } catch (IOException e) { } } }
    /** En-tetes utiles au client mHub (reglages renvoyes par une extension, delai a respecter). */
    static String mhubHeaders(Net.Res r) {
        StringBuilder b = new StringBuilder("{");
        if (r.headers != null) for (Map.Entry<String, List<String>> e : r.headers.entrySet()) {
            String k = e.getKey() == null ? "" : e.getKey().toLowerCase(Locale.ROOT); if (!k.startsWith("mhub-") && !k.equals("retry-after")) continue;
            if (b.length() > 1) b.append(','); b.append(Net.q(k)).append(':').append(Net.q(e.getValue().get(0)));
        }
        return b.append('}').toString();
    }
    static InputStream head(Net.Res r, InputStream body) throws IOException {
        return new SequenceInputStream(new ByteArrayInputStream(("{\"status\":" + r.status + ",\"type\":" + Net.q(r.type) + ",\"url\":" + Net.q(r.url) + ",\"cached\":" + r.cached + ",\"error\":" + Net.q(r.error) + ",\"h\":" + mhubHeaders(r) + "}\n").getBytes("UTF-8")), body);
    }

    /** Serveurs dont l'ancien WebView refuse le certificat : leurs pages passent par Net, qui verifie avec les racines recentes. */
    final Set<String> old = Collections.synchronizedSet(new HashSet<String>());
    boolean untrusted(android.net.http.SslError e) {
        String h = Uri.parse(String.valueOf(e.getUrl())).getHost();
        return Net.ssl != null && h != null && e.getPrimaryError() == android.net.http.SslError.SSL_UNTRUSTED && old.add(h);
    }
    WebResourceResponse viaNet(WebResourceRequest r) {
        Uri u = r.getUrl(); if (Net.ssl == null || u.getHost() == null || !old.contains(u.getHost()) || !"GET".equals(r.getMethod())) return null;
        Map<String, String> h = new HashMap<String, String>(r.getRequestHeaders()); h.remove("Accept-Encoding"); h.put("User-Agent", WebSettings.getDefaultUserAgent(this));
        CookieManager cm = CookieManager.getInstance(); String ck = cm.getCookie(u.toString()); if (ck != null) h.put("Cookie", ck);
        Net.Res x = Net.open(u.toString(), h, null, 20000); if (x.status < 200 || x.headers == null) return null;
        Map<String, String> o = new HashMap<String, String>();
        for (Map.Entry<String, List<String>> e : x.headers.entrySet()) {
            String k = e.getKey(); if (k == null || e.getValue().isEmpty()) continue;
            if (k.equalsIgnoreCase("Set-Cookie")) { for (String c : e.getValue()) cm.setCookie(x.url, c); continue; }
            if (k.equalsIgnoreCase("Content-Encoding") || k.equalsIgnoreCase("Content-Length") || k.equalsIgnoreCase("Transfer-Encoding")) continue;
            o.put(k, e.getValue().get(0));
        }
        String t = x.type, m = t.split(";")[0].trim(), cs = null; int i = t.toLowerCase(Locale.ROOT).indexOf("charset="); if (i > 0) cs = t.substring(i + 8).replace("\"", "").split(";")[0].trim();
        return new WebResourceResponse(m.isEmpty() ? "application/octet-stream" : m, cs, x.status, x.status < 300 ? "OK" : "Erreur", o, x.in);
    }

    // ---------- navigateur ----------
    void makeSite() {
        if (site != null) return;
        site = new TvWebView(this); WebSettings s = site.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false);
        s.setSupportMultipleWindows(true); s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setUseWideViewPort(true); s.setLoadWithOverviewMode(true); s.setBuiltInZoomControls(true); s.setDisplayZoomControls(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        CookieManager.getInstance().setAcceptThirdPartyCookies(site, false);
        site.setBackgroundColor(0xFF0B0D14);
        site.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, String u) {
                String h = Uri.parse(u).getHost();
                if (cine && h != null && !h.equals(siteHost)) return true; // un lecteur ne doit pas emmener ailleurs
                if (!u.startsWith("http://") && !u.startsWith("https://")) return true; // pas d'ouverture d'app par une page
                return filter.block(h, siteHost);
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl(); if ("lumora.local".equals(u.getHost())) return streams.serve(u, r);
                if (u.getPath() != null && u.getPath().endsWith("/mhub.js")) try { return new WebResourceResponse("text/javascript", "utf-8", new ByteArrayInputStream(hostJs().getBytes("UTF-8"))); } catch (IOException e) { }
                String h = u.getHost(), p = u.getPath() == null ? "" : u.getPath().toLowerCase(Locale.ROOT);
                if (!r.isForMainFrame() && filter.block(h, siteHost)) return new WebResourceResponse("text/plain", "utf-8", 204, "No Content", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
                if (isMedia(p, u.getQuery())) { String x = u.toString(); if (!media.contains(x) && media.size() < 40) media.add(x); }
                return viaNet(r);
            }
            @Override public void onReceivedSslError(final WebView v, SslErrorHandler h, android.net.http.SslError e) {
                h.cancel(); final String u = e.getUrl();
                if (untrusted(e)) { if (u != null && u.equals(v.getUrl()) || v.getProgress() < 30) v.post(new Runnable() { @Override public void run() { v.loadUrl(u); } }); }
                else if (Net.ssl == null) js("onSite('error','Certificat de sécurité refusé pour ce site')");
            }
            @Override public void onPageStarted(WebView v, String u, Bitmap f) { media.clear(); siteHost = String.valueOf(Uri.parse(u).getHost()); cine = false; siteTok = UUID.randomUUID().toString(); backDepth = 0; try { v.evaluateJavascript(hostJs(), null); } catch (IOException e) { } hello(); js("onSite('start'," + Net.q(u) + ")"); }
            @Override public void onPageFinished(WebView v, String u) { js("onSite('done'," + Net.q(u) + ")"); }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) js("onSite('error'," + Net.q(String.valueOf(e.getDescription())) + ")"); }
        });
        site.setWebChromeClient(new WebChromeClient() {
            @Override public void onShowCustomView(View v, CustomViewCallback c) {
                if (custom != null) { c.onCustomViewHidden(); return; }
                custom = v; customCb = c; v.setBackgroundColor(0xFF000000); root.addView(v, new FrameLayout.LayoutParams(-1, -1)); immersive(true);
                if (!tv) setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE); v.requestFocus();
            }
            @Override public void onHideCustomView() { closeCustom(); }
            @Override public boolean onCreateWindow(WebView v, boolean d, boolean g, Message m) { js("onSite('popup','')"); return false; } // fenetres surgissantes refusees
            @Override public void onPermissionRequest(PermissionRequest r) { r.deny(); }
            @Override public void onGeolocationPermissionsShowPrompt(String o, GeolocationPermissions.Callback c) { c.invoke(o, false, false); }
        });
        site.addJavascriptInterface(new SiteBridge(), "LumoraSite");
        root.addView(site, 1, new FrameLayout.LayoutParams(-1, -1)); // au-dessus de la video, sous l'interface
        site.setVisibility(View.INVISIBLE);
    }
    static boolean isMedia(String p, String q) {
        String all = p + (q == null ? "" : "?" + q.toLowerCase(Locale.ROOT));
        if (p.endsWith(".ts") || p.endsWith(".m4s") || p.endsWith(".js") || p.endsWith(".css") || p.endsWith(".vtt") || p.endsWith(".jpg") || p.endsWith(".png") || p.endsWith(".key")) return false;
        return all.contains(".m3u8") || all.contains(".mpd") || p.endsWith(".mp4") || p.endsWith(".webm") || p.endsWith(".m4v") || p.endsWith(".mov") || p.endsWith(".mkv");
    }

    // ---------- sites mHub : API publique window.mhub ----------
    volatile boolean cine; volatile String siteTok = ""; volatile int backDepth; final Streams streams = new Streams(this);
    final ExecutorService work = Executors.newFixedThreadPool(6); String hostSrc; final Map<String, Boolean> perm = new ConcurrentHashMap<String, Boolean>(); final Object permLock = new Object();
    synchronized String hostJs() throws IOException {
        if (hostSrc == null) { ByteArrayOutputStream o = new ByteArrayOutputStream(); Net.copy(getAssets().open("www/mhub-host.js"), o); hostSrc = o.toString("UTF-8").replace("__VERSION__", "1.1"); }
        return hostSrc;
    }
    void siteJs(final String c) { root.post(new Runnable() { @Override public void run() { if (site != null) site.evaluateJavascript(c, null); } }); }
    void hello() { siteJs("window.__lumoraT&&__lumoraT(" + Net.q(siteTok) + ")"); }
    /** Une seule question par site ; la reponse vient de l'utilisateur, dans l'interface. */
    boolean allowed(String host) {
        synchronized (permLock) {
            Boolean b = perm.get(host); if (b != null) return b;
            js("onMhub('ask'," + Net.q(host) + ")");
            try { permLock.wait(60000); } catch (InterruptedException e) { }
            b = perm.get(host); return b != null && b;
        }
    }
    /** Expose aux pages visitees : ne fait rien sans le jeton remis au cadre principal, ni sans l'accord de l'utilisateur. */
    class SiteBridge {
        @JavascriptInterface public String info() { return "{\"tv\":" + tv + "}"; }
        @JavascriptInterface public void hello() { MainActivity.this.hello(); }
        @JavascriptInterface public void req(final String tok, final String id, final String op, final String arg) {
            if (tok == null || !tok.equals(siteTok) || id == null || !id.matches("m\\d{1,9}")) return; final String host = siteHost;
            try { work.execute(new Runnable() { @Override public void run() {
                String r; try { r = mhub(host, op, arg); } catch (Exception e) { r = "{\"error\":" + Net.q(String.valueOf(e.getMessage())) + "}"; }
                if (tok.equals(siteTok)) siteJs("window.__lumoraR&&__lumoraR(" + Net.q(id) + "," + r + ")");
            } }); } catch (RejectedExecutionException e) { }
        }
    }
    static final String DENIED = "{\"error\":\"permission denied\",\"code\":\"permission_denied\"}";
    static Map<String, String> safe(JSONObject h) throws JSONException {
        Map<String, String> m = new TreeMap<String, String>(); if (h == null) return m; Iterator<String> k = h.keys();
        while (k.hasNext()) { String n = k.next(), l = n.toLowerCase(Locale.ROOT); if (l.equals("host") || l.equals("cookie") || l.equals("content-length") || l.equals("connection") || l.equals("accept-encoding") || l.equals("mediahubmx-signature") || l.equals("mhub-token")) continue; m.put(n, h.getString(n).replaceAll("[\\r\\n]", " ")); }
        return m;
    }
    String mhub(String host, String op, String arg) throws Exception {
        if (op.equals("store")) return siteStore(host, new JSONArray(arg));
        if (op.equals("fetch")) {
            if (!allowed(host)) return DENIED; JSONObject o = new JSONObject(arg); String rd = o.optString("r");
            Net.Res r = Net.open(o.getString("u"), safe(o.optJSONObject("h")), o.isNull("b") ? null : o.getString("b"), 20000, o.optString("m", "GET"), !rd.equals("manual"), true);
            if (r.status == 0) return "{\"error\":" + Net.q(r.error) + "}";
            ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] t = new byte[32768]; int n;
            try { while ((n = r.in.read(t)) > 0) { b.write(t, 0, n); if (b.size() > 16 << 20) return "{\"error\":\"reponse trop lourde\"}"; } } finally { r.in.close(); }
            JSONObject h = new JSONObject(); if (r.headers != null) for (Map.Entry<String, List<String>> e : r.headers.entrySet()) if (e.getKey() != null && !e.getKey().toLowerCase(Locale.ROOT).startsWith("set-cookie") && !e.getKey().equalsIgnoreCase("content-encoding") && !e.getKey().equalsIgnoreCase("content-length")) h.put(e.getKey(), e.getValue().get(0));
            boolean moved = !r.url.equals(o.getString("u")); if (moved && rd.equals("error")) return "{\"error\":\"redirect\"}";
            return "{\"status\":" + r.status + ",\"url\":" + Net.q(r.url) + ",\"rd\":" + moved + ",\"h\":" + h.toString().replace("\u2028", "").replace("\u2029", "") + ",\"b\":\"" + android.util.Base64.encodeToString(b.toByteArray(), android.util.Base64.NO_WRAP) + "\"}";
        }
        if (op.equals("stream")) {
            JSONObject o = new JSONObject(arg); Map<String, String> h = safe(o.optJSONObject("h")); String u = o.getString("u");
            if (h.isEmpty() && !o.optBoolean("c")) return "{\"url\":" + Net.q(u) + ",\"entry\":" + Net.q(u) + ",\"proxied\":false}";
            if (!allowed(host)) return DENIED; return streams.open(u, h);
        }
        if (op.equals("unstream")) { streams.close(new JSONArray("[" + arg + "]").getString(0)); return "null"; }
        if (op.equals("back")) { backDepth = Integer.parseInt(arg); return "null"; }
        if (op.equals("immersive") || op.equals("exit") || op.equals("search") || op.equals("opensearch")) { js("onMhub(" + Net.q(op) + "," + (arg == null || arg.isEmpty() ? "null" : new JSONArray("[" + arg + "]").get(0) instanceof String ? Net.q(new JSONArray("[" + arg + "]").getString(0)) : arg) + ")"); return "null"; }
        return "null";
    }
    /** Rangement propre a chaque site : 4 Mo, 512 Ko par valeur. */
    String siteStore(String host, JSONArray a) throws Exception {
        synchronized (store) {
            File f = new File(store, "site-" + Net.hash(host)); JSONObject o = new JSONObject();
            if (f.exists()) try { ByteArrayOutputStream b = new ByteArrayOutputStream(); Net.copy(new FileInputStream(f), b); o = new JSONObject(b.toString("UTF-8")); } catch (JSONException e) { }
            String op = a.getString(0), k = a.optString(1, "");
            if (op.equals("get")) return o.has(k) ? Net.q(o.getString(k)) : "null";
            if (op.equals("keys") || op.equals("entries")) { JSONArray l = new JSONArray(); JSONObject m = new JSONObject(); Iterator<String> i = o.keys(); while (i.hasNext()) { String n = i.next(); l.put(n); if (a.isNull(1) || n.startsWith(k)) m.put(n, o.getString(n)); } return op.equals("keys") ? l.toString() : m.toString(); }
            if (op.equals("quota")) return "{\"total\":4194304,\"used\":" + (f.exists() ? f.length() : 0) + ",\"perValue\":524288,\"keys\":5000,\"keysUsed\":" + o.length() + "}";
            if (op.equals("set")) { String v = a.getString(2); if (v.length() > 524288 || f.length() + v.length() > 4194304 || o.length() >= 5000 && !o.has(k)) return "{\"error\":\"quota\"}"; o.put(k, v); }
            else if (op.equals("remove")) o.remove(k);
            FileOutputStream w = new FileOutputStream(f); w.write(o.toString().getBytes("UTF-8")); w.close(); return "null";
        }
    }

    void closeCustom() {
        if (custom == null) return;
        root.removeView(custom); custom = null; if (customCb != null) customCb.onCustomViewHidden(); customCb = null; immersive(tv);
        if (!tv) setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED); ui.requestFocus();
    }
    void mode(String m, int topPx) {
        siteMode = m; siteTop = topPx;
        // touch : barre seule au-dessus du site ; over : interface transparente sur le site (menus) ; keys : la telecommande pilote le site
        FrameLayout.LayoutParams a = new FrameLayout.LayoutParams(-1, m.equals("touch") || m.equals("keys") ? Math.max(1, topPx) : -1); ui.setLayoutParams(a);
        if (site == null) return;
        FrameLayout.LayoutParams b = new FrameLayout.LayoutParams(-1, -1); b.topMargin = m.equals("hidden") ? 0 : topPx; site.setLayoutParams(b);
        site.setVisibility(m.equals("hidden") ? View.INVISIBLE : View.VISIBLE);
        if (m.equals("keys")) site.requestFocus(); else if (!m.equals("touch")) ui.requestFocus();
    }
    void tap(float x, float y) {
        if (site == null) return; long t = SystemClock.uptimeMillis(); y -= siteTop;
        MotionEvent d = MotionEvent.obtain(t, t, MotionEvent.ACTION_DOWN, x, y, 0), u = MotionEvent.obtain(t, t + 60, MotionEvent.ACTION_UP, x, y, 0);
        d.setSource(InputDevice.SOURCE_TOUCHSCREEN); u.setSource(InputDevice.SOURCE_TOUCHSCREEN);
        site.requestFocus(); site.dispatchTouchEvent(d); site.dispatchTouchEvent(u); d.recycle(); u.recycle();
    }

    // ---------- telecommande ----------
    static String key(int c) {
        if (c >= KeyEvent.KEYCODE_0 && c <= KeyEvent.KEYCODE_9) return "" + (c - KeyEvent.KEYCODE_0);
        if (c >= KeyEvent.KEYCODE_NUMPAD_0 && c <= KeyEvent.KEYCODE_NUMPAD_9) return "" + (c - KeyEvent.KEYCODE_NUMPAD_0);
        switch (c) {
            case KeyEvent.KEYCODE_DPAD_UP: return "up"; case KeyEvent.KEYCODE_DPAD_DOWN: return "down";
            case KeyEvent.KEYCODE_DPAD_LEFT: return "left"; case KeyEvent.KEYCODE_DPAD_RIGHT: return "right";
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER: case KeyEvent.KEYCODE_NUMPAD_ENTER: case KeyEvent.KEYCODE_BUTTON_A: return "ok";
            case KeyEvent.KEYCODE_BACK: case KeyEvent.KEYCODE_ESCAPE: case KeyEvent.KEYCODE_BUTTON_B: return "back";
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: case KeyEvent.KEYCODE_HEADSETHOOK: return "toggle";
            case KeyEvent.KEYCODE_MEDIA_PLAY: return "play"; case KeyEvent.KEYCODE_MEDIA_PAUSE: return "pause"; case KeyEvent.KEYCODE_MEDIA_STOP: return "stop";
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD: return "ff"; case KeyEvent.KEYCODE_MEDIA_REWIND: return "rew";
            case KeyEvent.KEYCODE_MEDIA_NEXT: return "next"; case KeyEvent.KEYCODE_MEDIA_PREVIOUS: return "prev";
            case KeyEvent.KEYCODE_CHANNEL_UP: case KeyEvent.KEYCODE_PAGE_UP: return "chup"; case KeyEvent.KEYCODE_CHANNEL_DOWN: case KeyEvent.KEYCODE_PAGE_DOWN: return "chdown";
            case KeyEvent.KEYCODE_MENU: case KeyEvent.KEYCODE_INFO: return "menu"; case KeyEvent.KEYCODE_GUIDE: return "guide";
        }
        return null;
    }
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        String k = key(e.getKeyCode());
        if (k == null || !live) return super.dispatchKeyEvent(e);
        boolean down = e.getAction() == KeyEvent.ACTION_DOWN;
        if (custom != null) { if (k.equals("back")) { if (!down) closeCustom(); return true; } return super.dispatchKeyEvent(e); }
        if (typing && !k.equals("back")) return super.dispatchKeyEvent(e);
        if ((siteMode.equals("touch") || siteMode.equals("keys")) && !k.equals("back") && !k.equals("menu")) return super.dispatchKeyEvent(e);
        if (siteMode.equals("keys") && k.equals("menu")) { js("onKey('menu'," + (down ? 1 : 0) + ")"); return true; }
        if (k.equals("back") && backDepth > 0 && (siteMode.equals("touch") || siteMode.equals("keys") || siteMode.equals("cursor"))) {
            if (down && e.getRepeatCount() == 0) { final int was = backDepth; backDepth = -1; siteJs("window.__lumoraE&&__lumoraE('mhubback')"); root.postDelayed(new Runnable() { @Override public void run() { if (backDepth == -1) backDepth = 0; } }, 400); }
            return true;
        }
        js("onKey(" + Net.q(k) + "," + (down ? e.getRepeatCount() + 1 : 0) + ")");
        return true;
    }

    /** Sur TV, le clavier a l'ecran ne passe pas en plein ecran (il recouvrait tout l'ecran) : il reste en bas, le champ visible au-dessus. */
    class TvWebView extends WebView {
        TvWebView(Context c) { super(c); }
        @Override public InputConnection onCreateInputConnection(EditorInfo o) { InputConnection ic = super.onCreateInputConnection(o); if (tv && o != null) o.imeOptions |= EditorInfo.IME_FLAG_NO_EXTRACT_UI | EditorInfo.IME_FLAG_NO_FULLSCREEN; return ic; }
    }
    // ---------- mise a jour ----------
    File pendingApk;
    int vcode() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception e) { return 0; } }
    void updJs(String etat, String m) { js("window.onUpdate&&onUpdate({etat:'" + etat + "',m:" + Net.q(m) + "})"); }
    /** Android 7 et plus : dossier prive servi par ApkProvider. Android 6 : dossier de l'app sur le stockage, lisible par l'installateur. */
    File updDir() { File base = Build.VERSION.SDK_INT < 24 && getExternalCacheDir() != null ? getExternalCacheDir() : getCacheDir(); File d = new File(base, "maj"); d.mkdirs(); File[] old = d.listFiles(); if (old != null) for (File x : old) if (System.currentTimeMillis() - x.lastModified() > 7L * 86400000L) x.delete(); return d; }
    String checkApk(File f) {
        try {
            PackageManager pm = getPackageManager(); PackageInfo n = pm.getPackageArchiveInfo(f.getPath(), PackageManager.GET_SIGNATURES);
            if (n == null) { f.delete(); return "Le fichier téléchargé n'est pas un APK lisible"; }
            if (!getPackageName().equals(n.packageName)) { f.delete(); return "Ce fichier n'est pas Lumora : mise à jour refusée"; }
            PackageInfo me = pm.getPackageInfo(getPackageName(), PackageManager.GET_SIGNATURES);
            if (n.versionCode <= me.versionCode) return "Cette version est déjà installée";
            // Android refuse de toute facon une signature differente ; on previent avant, quand la signature est lisible
            if (n.signatures != null && n.signatures.length > 0 && me.signatures != null && me.signatures.length > 0 && !n.signatures[0].equals(me.signatures[0])) { f.delete(); return "Signature différente de celle de Lumora : mise à jour refusée par sécurité"; }
            return null;
        } catch (Exception e) { return "Vérification impossible : " + e.getMessage(); }
    }
    boolean canInstall() { if (Build.VERSION.SDK_INT < 26) return true; try { return (Boolean) PackageManager.class.getMethod("canRequestPackageInstalls").invoke(getPackageManager()); } catch (Exception e) { return true; } }
    void install(final File f) {
        runOnUiThread(new Runnable() { @Override public void run() {
            try {
                if (!canInstall()) { pendingApk = f; Intent s = new Intent("android.settings.MANAGE_UNKNOWN_APP_SOURCES", Uri.parse("package:" + getPackageName())); s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(s); updJs("autoriser", ""); return; }
                Intent i = new Intent(Intent.ACTION_VIEW);
                if (Build.VERSION.SDK_INT >= 24) { i.setDataAndType(Uri.parse("content://" + getPackageName() + ".maj/" + f.getName()), ApkProvider.TYPE); i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION); }
                else { f.setReadable(true, false); i.setDataAndType(Uri.fromFile(f), ApkProvider.TYPE); }
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(i); updJs("installe", "");
            } catch (Exception e) { updJs("erreur", "Impossible d'ouvrir l'installateur d'Android : " + e.getMessage()); }
        } });
    }
    // ---------- systeme ----------
    /** Sur TV, barres systeme toujours cachees (certaines TV « smart » affichent une barre de navigation qui mangeait le bas de l'ecran). */
    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f && tv) immersive(true); }
    void immersive(boolean on) {
        on = on || tv;
        getWindow().getDecorView().setSystemUiVisibility(on ? View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION : 0);
    }
    String shared(Intent i) {
        if (i == null) return null;
        if (Intent.ACTION_SEND.equals(i.getAction())) return i.getStringExtra(Intent.EXTRA_TEXT);
        if (Intent.ACTION_VIEW.equals(i.getAction())) { String s = i.getDataString(); return s != null && s.startsWith("http") ? s : null; }
        return null;
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); String s = shared(i); if (s != null) js("onShared(" + Net.q(s) + ")"); }
    @Override protected void onActivityResult(int rq, int rs, Intent d) {
        if (rq == R_FILE && fileCb != null) { fileCb.onReceiveValue(rs == RESULT_OK && d != null && d.getData() != null ? new Uri[]{d.getData()} : null); fileCb = null; }
        if (rq == R_VPN) { if (rs == RESULT_OK) startService(new Intent(this, DnsVpnService.class)); js("onVpn(" + (rs == RESULT_OK) + ")"); }
    }
    @Override public void onRequestPermissionsResult(int rq, String[] p, int[] g) {
        if (rq == R_CAM && camReq != null) { if (g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED) camReq.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE}); else camReq.deny(); camReq = null; }
    }
    boolean inPip() { try { return (Boolean) Activity.class.getMethod("isInPictureInPictureMode").invoke(this); } catch (Exception e) { return false; } }
    @Override protected void onPause() { super.onPause(); js("onApp('pause'," + inPip() + ")"); if (site != null && !inPip()) site.onPause(); }
    @Override protected void onResume() { super.onResume(); if (tv) immersive(true); if (pendingApk != null && canInstall()) { File f = pendingApk; pendingApk = null; install(f); } if (site != null) site.onResume(); js("onApp('resume',false)"); }
    @Override protected void onStop() { super.onStop(); js("onApp('stop',false)"); if (tv) np.cmd("pause", ""); }
    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); root.post(new Runnable() { @Override public void run() { np.size(); js("onApp(" + (inPip() ? "'pipOn'" : "'pipOff'") + ",false)"); } }); }
    @Override protected void onDestroy() { if (server != null) server.stop(); np.close(); if (site != null) site.destroy(); ui.destroy(); super.onDestroy(); }

    void updateLists(boolean force) {
        File f = new File(getFilesDir(), "hosts.txt");
        long at = f.lastModified(); // sans fichier, la liste livree avec l'app fait foi : pas de telechargement au premier lancement
        if (!f.exists()) try { at = getPackageManager().getPackageInfo(getPackageName(), 0).lastUpdateTime; } catch (Exception e) { }
        if (!force && System.currentTimeMillis() - at < 7L * 86400000) return;
        Net.Res r = Net.open("https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts", null, null, 30000);
        if (r.status == 200) try {
            File t = new File(getFilesDir(), "hosts.tmp"); Net.copy(r.in, new FileOutputStream(t));
            if (filter.load(new FileInputStream(t)) > 0) t.renameTo(f); else t.delete();
        } catch (IOException e) { }
        js("onLists(" + (r.status == 200) + ")");
    }

    // ---------- serveur local ----------
    @Override public String name() { return Build.MODEL; }
    @Override public InputStream asset(String n) throws IOException { return getAssets().open("www/" + n); }
    @Override public String api(String body, String ip) {
        String id = UUID.randomUUID().toString(); SynchronousQueue<String> q = new SynchronousQueue<String>(); waits.put(id, q);
        js("onApi(" + Net.q(id) + "," + Net.q(body) + "," + Net.q(ip) + ")");
        try { String r = q.poll(12, TimeUnit.SECONDS); return r == null ? "{\"error\":\"La TV ne repond pas\"}" : r; }
        catch (InterruptedException e) { return "{\"error\":\"interrompu\"}"; } finally { waits.remove(id); }
    }

    /** Fonctions offertes a l'interface interne. Jamais exposees aux sites visites. */
    class Bridge {
        void run(Runnable r) { runOnUiThread(r); }
        @JavascriptInterface public String info() {
            List<java.net.InetAddress[]> n = TvServer.nets();
            return "{\"tv\":" + tv + ",\"sdk\":" + Build.VERSION.SDK_INT + ",\"model\":" + Net.q(Build.MODEL) + ",\"ip\":" + Net.q(n.isEmpty() ? "" : n.get(0)[0].getHostAddress())
                + ",\"port\":" + (server == null ? 0 : server.port) + ",\"density\":" + getResources().getDisplayMetrics().density + ",\"det\":" + det + ",\"sure\":" + sure + ",\"sup\":" + Net.q(sup) + ",\"vc\":" + vcode() + "}";
        }
        @JavascriptInterface public String get(String k) {
            try { ByteArrayOutputStream o = new ByteArrayOutputStream(); Net.copy(new FileInputStream(new File(store, Net.hash(k))), o); return o.toString("UTF-8"); } catch (IOException e) { return null; }
        }
        @JavascriptInterface public boolean set(String k, String v) {
            synchronized (store) { File f = new File(store, Net.hash(k)), t = new File(store, "tmp");
                try { FileOutputStream o = new FileOutputStream(t); o.write(v.getBytes("UTF-8")); o.getFD().sync(); o.close(); return t.renameTo(f); } catch (IOException e) { return false; } }
        }
        /** Mise a jour depuis GitHub : telechargement, verifications (empreinte, paquet, version, signature), puis installateur d'Android. */
        @JavascriptInterface public void update(final String url, final String sha, final int code) {
            if (url == null || !url.startsWith("https://")) { updJs("erreur", "Adresse de mise à jour invalide"); return; }
            new Thread(new Runnable() { @Override public void run() {
                File f = new File(updDir(), "Lumora-" + Math.max(0, code) + ".apk");
                String err = Updater.get(url, f, sha, new Updater.Progress() { @Override public void at(long d, long t) { js("window.onUpdate&&onUpdate({etat:'dl',fait:" + d + ",total:" + t + "})"); } });
                if (err == null) err = checkApk(f);
                if (err != null) { updJs("erreur", err); return; }
                updJs("pret", ""); install(f);
            } }).start();
        }
        /** Type d'appareil choisi (auto, tv, tel) : enregistre puis l'ecran redemarre dans le bon mode. */
        @JavascriptInterface public void support(String v) { if (!"tv".equals(v) && !"tel".equals(v)) v = "auto"; set("support", v); run(new Runnable() { @Override public void run() { recreate(); } }); }
        /** Lien vers l'exterieur (page web ou e-mail du support), ouvert dans l'app adaptee de l'appareil. */
        @JavascriptInterface public boolean outside(String u) {
            if (u == null || !(u.startsWith("https://") || u.startsWith("mailto:"))) return false;
            try { Intent i = new Intent(u.startsWith("mailto:") ? Intent.ACTION_SENDTO : Intent.ACTION_VIEW, Uri.parse(u)); i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(i); return true; } catch (Exception e) { return false; }
        }
        @JavascriptInterface public void del(String k) { new File(store, Net.hash(k)).delete(); }
        @JavascriptInterface public String sha(String s) { return Net.hash(s); }
        @JavascriptInterface public void clearCache() { net.clear(); }
        @JavascriptInterface public void forget(String sid) { net.forget(sid); }
        @JavascriptInterface public void typing(boolean b) { typing = b; }
        @JavascriptInterface public void ime(final boolean on) { run(new Runnable() { @Override public void run() {
            InputMethodManager m = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
            if (on) { ui.requestFocus(); m.showSoftInput(ui, InputMethodManager.SHOW_FORCED); } else m.hideSoftInputFromWindow(ui.getWindowToken(), 0);
        } }); }
        @JavascriptInterface public void siteOpen(final String u) { run(new Runnable() { @Override public void run() { makeSite(); media.clear(); site.onResume(); site.loadUrl(u); } }); }
        @JavascriptInterface public void siteMode(final String m, final float top) { run(new Runnable() { @Override public void run() { mode(m, Math.round(top * getResources().getDisplayMetrics().density)); } }); }
        @JavascriptInterface public void siteBack() { run(new Runnable() { @Override public void run() { if (site != null && site.canGoBack()) site.goBack(); else js("onSite('noback','')"); } }); }
        @JavascriptInterface public void siteReload() { run(new Runnable() { @Override public void run() { if (site != null) site.reload(); } }); }
        @JavascriptInterface public void sitePause() { run(new Runnable() { @Override public void run() { if (site != null) site.evaluateJavascript("[].forEach.call(document.querySelectorAll('video,audio'),function(v){try{v.pause()}catch(e){}})", null); } }); }
        @JavascriptInterface public void siteCine(final String id, final boolean on) { run(new Runnable() { @Override public void run() {
            if (site == null) { cb(id, "\"none\""); return; } cine = on; site.getSettings().setMediaPlaybackRequiresUserGesture(!on);
            try { ByteArrayOutputStream o = new ByteArrayOutputStream(); Net.copy(getAssets().open("www/cine.js"), o);
                site.evaluateJavascript(o.toString("UTF-8").replace("__ON__", String.valueOf(on)), new ValueCallback<String>() { @Override public void onReceiveValue(final String v) {
                    cb(id, v == null ? "null" : v); if (v != null && (v.contains("frame") || v.contains("paused"))) root.postDelayed(new Runnable() { @Override public void run() { if (cine && site != null) tap(site.getWidth() / 2f, siteTop + site.getHeight() / 2f); } }, 900);
                } });
            } catch (IOException e) { cb(id, "\"none\""); }
        } }); }
        @JavascriptInterface public void siteEvent(String t, String json) { siteJs("window.__lumoraE&&__lumoraE(" + Net.q(t) + "," + json + ")"); }
        @JavascriptInterface public void mhubAllow(String host, boolean ok) { synchronized (permLock) { perm.put(host, ok); permLock.notifyAll(); } }
        @JavascriptInterface public void siteClose() { run(new Runnable() { @Override public void run() { mode("hidden", 0); if (site != null) { root.removeView(site); site.destroy(); site = null; } } }); }
        @JavascriptInterface public void siteTap(final float x, final float y) { run(new Runnable() { @Override public void run() { float d = getResources().getDisplayMetrics().density; tap(x * d, y * d); } }); }
        @JavascriptInterface public void siteScroll(final float dy) { run(new Runnable() { @Override public void run() { if (site != null) site.scrollBy(0, Math.round(dy * getResources().getDisplayMetrics().density)); } }); }
        @JavascriptInterface public void siteRead(final String id) { run(new Runnable() { @Override public void run() {
            if (site == null) { cb(id, "null"); return; }
            try { ByteArrayOutputStream o = new ByteArrayOutputStream(); Net.copy(getAssets().open("www/beau.js"), o);
                site.evaluateJavascript(o.toString("UTF-8"), new ValueCallback<String>() { @Override public void onReceiveValue(String v) {
                    StringBuilder b = new StringBuilder("["); synchronized (media) { for (String s : media) { if (b.length() > 1) b.append(','); b.append(Net.q(s)); } }
                    cb(id, "{\"page\":" + (v == null ? "null" : v) + ",\"media\":" + b.append(']') + "}");
                } });
            } catch (IOException e) { cb(id, "null"); }
        } }); }
        @JavascriptInterface public void siteType(final String v, final boolean go) { run(new Runnable() { @Override public void run() { if (site != null) site.evaluateJavascript("(function(v,go){var e=document.activeElement;if(!e||!('value' in e))return;e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));if(go&&e.form){if(e.form.requestSubmit)e.form.requestSubmit();else e.form.submit()}})(" + Net.q(v) + "," + go + ")", null); } }); }
        @JavascriptInterface public void siteForget() { run(new Runnable() { @Override public void run() { CookieManager.getInstance().removeAllCookies(null); WebStorage.getInstance().deleteAllData(); } }); }
        @JavascriptInterface public void npOpen(final String u, final String h, final int at) { run(new Runnable() { @Override public void run() { np.open(u, map(h), at); } }); }
        @JavascriptInterface public void np(final String c, final String a) { run(new Runnable() { @Override public void run() { np.cmd(c, a); } }); }
        @JavascriptInterface public String npState() { return np.state(); }
        @JavascriptInterface public void vol(int d) { ((AudioManager) getSystemService(AUDIO_SERVICE)).adjustStreamVolume(AudioManager.STREAM_MUSIC, d > 0 ? AudioManager.ADJUST_RAISE : AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI); }
        @JavascriptInterface public void bright(final float v) { run(new Runnable() { @Override public void run() { WindowManager.LayoutParams p = getWindow().getAttributes(); p.screenBrightness = v < 0 ? -1 : Math.max(0.02f, Math.min(1, v)); getWindow().setAttributes(p); } }); }
        @JavascriptInterface public void video(final boolean on) { run(new Runnable() { @Override public void run() {
            if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            immersive(on || tv); if (!tv) setRequestedOrientation(on ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        } }); }
        @JavascriptInterface public void pip() { run(new Runnable() { @Override public void run() { try { Activity.class.getMethod("enterPictureInPictureMode").invoke(MainActivity.this); } catch (Exception e) { js("toast('Image dans l\\'image indisponible sur cet appareil')"); } } }); }
        @JavascriptInterface public void ext(final String u, final String title) { run(new Runnable() { @Override public void run() {
            Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse(u), "video/*").putExtra("title", title);
            try { startActivity(new Intent(i).setPackage("org.videolan.vlc")); } catch (Exception e) { try { startActivity(Intent.createChooser(i, "Lire avec")); } catch (Exception x) { js("toast('Aucun autre lecteur installe')"); } }
        } }); }
        @JavascriptInterface public void browse(final String u) { run(new Runnable() { @Override public void run() { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(u))); } catch (Exception e) { js("toast('Aucun navigateur installe')"); } } }); }
        @JavascriptInterface public String clip() {
            final SynchronousQueue<String> q = new SynchronousQueue<String>();
            run(new Runnable() { @Override public void run() { String s = ""; try { ClipData c = ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).getPrimaryClip(); if (c != null && c.getItemCount() > 0) s = String.valueOf(c.getItemAt(0).coerceToText(MainActivity.this)); } catch (Exception e) { } q.offer(s); } });
            try { String s = q.poll(2, TimeUnit.SECONDS); return s == null ? "" : s; } catch (InterruptedException e) { return ""; }
        }
        @JavascriptInterface public String dl(String url, String name) {
            try {
                File d = getExternalFilesDir(Environment.DIRECTORY_MOVIES); String f = name.replaceAll("[^\\p{L}\\p{N} ._-]", "_");
                DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url)).setTitle(name).setDestinationUri(Uri.fromFile(new File(d, f)))
                    .addRequestHeader("User-Agent", Net.UA).setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                String ck = CookieManager.getInstance().getCookie(url); if (ck != null) r.addRequestHeader("Cookie", ck);
                return "" + ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(r);
            } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public String dls() {
            StringBuilder b = new StringBuilder("{");
            Cursor: try {
                android.database.Cursor c = ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).query(new DownloadManager.Query());
                if (c == null) break Cursor;
                while (c.moveToNext()) {
                    if (b.length() > 1) b.append(',');
                    b.append('"').append(c.getLong(c.getColumnIndex(DownloadManager.COLUMN_ID))).append("\":[").append(c.getInt(c.getColumnIndex(DownloadManager.COLUMN_STATUS))).append(',')
                     .append(c.getLong(c.getColumnIndex(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))).append(',').append(c.getLong(c.getColumnIndex(DownloadManager.COLUMN_TOTAL_SIZE_BYTES))).append(',')
                     .append(Net.q(c.getString(c.getColumnIndex(DownloadManager.COLUMN_LOCAL_URI)))).append(']');
                }
                c.close();
            } catch (Exception e) { }
            return b.append('}').toString();
        }
        @JavascriptInterface public void dlDel(String id) { try { ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).remove(Long.parseLong(id)); } catch (Exception e) { } }
        @JavascriptInterface public void filterSet(boolean on, boolean log, String allow, String extra) {
            List<String> a = list(allow), b = list(extra); rulesA = a; rulesB = b; filter.on = on; filter.logOn = log; filter.rules(a, b); if (!log) synchronized (filter.log) { filter.log.clear(); }
        }
        List<String> list(String j) { List<String> l = new ArrayList<String>(); try { JSONArray a = new JSONArray(j); for (int i = 0; i < a.length(); i++) l.add(a.getString(i)); } catch (JSONException e) { } return l; }
        @JavascriptInterface public String filterInfo() {
            StringBuilder l = new StringBuilder("["); synchronized (filter.log) { for (String s : filter.log) { if (l.length() > 1) l.append(','); l.append(Net.q(s)); } }
            File f = new File(getFilesDir(), "hosts.txt");
            return "{\"blocked\":" + filter.blocked + ",\"size\":" + filter.size() + ",\"updated\":" + (f.exists() ? f.lastModified() : 0) + ",\"vpn\":" + DnsVpnService.running + ",\"log\":" + l + "]}";
        }
        @JavascriptInterface public void filterUpdate() { new Thread() { @Override public void run() { updateLists(true); } }.start(); }
        @JavascriptInterface public void vpn(final boolean on) { run(new Runnable() { @Override public void run() {
            if (!on) { startService(new Intent(MainActivity.this, DnsVpnService.class).setAction("stop")); js("onVpn(false)"); return; }
            try { Intent i = VpnService.prepare(MainActivity.this); if (i != null) startActivityForResult(i, R_VPN); else { startService(new Intent(MainActivity.this, DnsVpnService.class)); js("onVpn(true)"); } }
            catch (Exception e) { js("onVpn(false)"); js("toast('Filtre DNS non pris en charge par cet appareil')"); }
        } }); }
        @JavascriptInterface public void serve(boolean on) {
            synchronized (MainActivity.this) {
                if (!on) { if (server != null) server.stop(); server = null; if (lock != null && lock.isHeld()) lock.release(); return; }
                if (server != null) return;
                server = new TvServer(MainActivity.this); if (!server.start()) { server = null; return; }
                try { lock = ((WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE)).createMulticastLock("lumora"); lock.acquire(); } catch (Exception e) { }
            }
        }
        @JavascriptInterface public void reply(String id, String json) { SynchronousQueue<String> q = waits.get(id); if (q != null) try { q.offer(json, 1, TimeUnit.SECONDS); } catch (InterruptedException e) { } }
        @JavascriptInterface public void discover(final String id) { new Thread() { @Override public void run() { cb(id, TvServer.discover(3000)); } }.start(); }
        @JavascriptInterface public void quit() { run(new Runnable() { @Override public void run() { moveTaskToBack(true); } }); }
    }
}
