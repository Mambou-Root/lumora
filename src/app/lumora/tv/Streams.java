package app.lumora.tv;

import android.net.Uri;
import android.webkit.*;
import java.io.*;
import java.net.URL;
import java.net.URLEncoder;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/** openStream de l'API mHub : sert un flux avec les en-tetes que le site a declares. */
class Streams {
    final MainActivity act; final Map<String, Map<String, String>> open = new ConcurrentHashMap<String, Map<String, String>>();
    Streams(MainActivity a) { act = a; }
    String open(String url, Map<String, String> h) throws IOException {
        if (open.size() > 30) open.clear(); String id = UUID.randomUUID().toString().replace("-", ""), base = "https://lumora.local/s/" + id, e = Net.q(base + "?u=" + URLEncoder.encode(url, "UTF-8"));
        open.put(id, h); return "{\"url\":" + e + ",\"entry\":" + e + ",\"base\":" + Net.q(base) + ",\"proxied\":true}";
    }
    void close(String u) { int i = u.indexOf("/s/"); if (i > 0 && u.length() >= i + 35) open.remove(u.substring(i + 3, i + 35)); }
    static WebResourceResponse res(int code, String type, InputStream in, Map<String, String> h) { h.put("Access-Control-Allow-Origin", "*"); return new WebResourceResponse(type, null, code, code < 300 ? "OK" : "Erreur", h, in); }
    WebResourceResponse serve(Uri u, WebResourceRequest r) {
        Map<String, String> out = new HashMap<String, String>(); InputStream none = new ByteArrayInputStream(new byte[0]);
        String p = u.getPath(), url = u.getQueryParameter("u"); Map<String, String> h = p != null && p.startsWith("/s/") ? open.get(p.substring(3)) : null; if (h == null || url == null) return res(404, "text/plain", none, out);
        h = new TreeMap<String, String>(h); String rg = r.getRequestHeaders().get("Range"); if (rg != null) h.put("Range", rg);
        Net.Res x = Net.open(url, h, null, 20000, "GET", true, true); if (x.status < 200) return res(502, "text/plain", none, out);
        String t = x.type.split(";")[0].trim(); String[] keep = {"Content-Range", "Accept-Ranges", "Content-Length"};
        if (x.headers != null) for (String k : keep) for (Map.Entry<String, List<String>> e : x.headers.entrySet()) if (k.equalsIgnoreCase(e.getKey())) out.put(k, e.getValue().get(0));
        if (t.toLowerCase(Locale.ROOT).contains("mpegurl") || url.split("\\?")[0].endsWith(".m3u8")) try {
            ByteArrayOutputStream b = new ByteArrayOutputStream(); Net.copy(x.in, b); out.remove("Content-Length");
            return res(x.status, "application/vnd.apple.mpegurl", new ByteArrayInputStream(rewrite(b.toString("UTF-8"), x.url, "https://lumora.local" + p).getBytes("UTF-8")), out);
        } catch (IOException e) { return res(502, "text/plain", none, out); }
        return res(x.status, t.isEmpty() ? "application/octet-stream" : t, x.in, out);
    }
    /** Fait passer chaque segment d'une playlist HLS par la meme entree. */
    static String rewrite(String s, String base, String via) throws IOException {
        StringBuilder o = new StringBuilder(); URL b = new URL(base);
        for (String l : s.split("\r?\n")) {
            if (l.startsWith("#")) { int i = l.indexOf("URI=\""); if (i > 0) { int j = l.indexOf('"', i + 5); if (j > 0) l = l.substring(0, i + 5) + via + "?u=" + URLEncoder.encode(new URL(b, l.substring(i + 5, j)).toString(), "UTF-8") + l.substring(j); } }
            else if (!l.trim().isEmpty()) l = via + "?u=" + URLEncoder.encode(new URL(b, l.trim()).toString(), "UTF-8");
            o.append(l).append('\n');
        }
        return o.toString();
    }
}
