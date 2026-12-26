package app.lumora.tv;

import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.zip.GZIPInputStream;

/** Requetes HTTP sans contrainte CORS, avec cache disque. Aucun import Android : testable sur PC. */
public class Net {
    public static final String UA = "Lumora/1.0 (Android)";
    /** Racines supplementaires, seulement sur Android 6 et 7. */
    public static volatile javax.net.ssl.SSLSocketFactory ssl;
    final File dir;
    /** Copies des sources (listes IPTV, guide TV) : dossier permanent de l'app, que le systeme et les « nettoyeurs » des TV ne vident pas. */
    final File keep;

    public Net(File cacheDir) { this(cacheDir, null); }
    public Net(File cacheDir, File keepDir) { dir = cacheDir; dir.mkdirs(); keep = keepDir; if (keep != null) keep.mkdirs(); }

    /** Dossier de copie permanente d'une source (null si aucun). */
    public File keepDir(String sid) {
        if (keep == null || sid == null || sid.length() == 0) return null;
        return new File(keep, sid.replaceAll("[^A-Za-z0-9_.-]", "_"));
    }
    /** Efface les copies d'une source supprimee. */
    public void forget(String sid) { File d = keepDir(sid); if (d == null) return; File[] l = d.listFiles(); if (l != null) for (File f : l) f.delete(); d.delete(); }

    public Res fetch(String url, Map<String, String> headers, String body, double cacheHours, String sid) {
        File d = keepDir(sid);
        if (d == null || cacheHours <= 0) return fetch(url, headers, body, cacheHours);
        d.mkdirs();
        String name = hash(url + "|" + (headers == null ? "" : headers.toString()));
        File f = new File(d, name), old = new File(dir, name);
        // Copie laissee par une version precedente dans le cache : on la garde au lieu de tout retelecharger.
        if (!f.exists() && old.exists() && !old.renameTo(f)) { try { copy(new FileInputStream(old), new FileOutputStream(f)); } catch (IOException e) { f.delete(); } }
        return fetch(url, headers, body, cacheHours, f);
    }

    public static class Res {
        public int status; public String type = ""; public String url = ""; public InputStream in; public String error;
        public boolean cached; public Map<String, List<String>> headers;
    }

    public static String hash(String s) {
        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest(s.getBytes("UTF-8"));
            StringBuilder b = new StringBuilder();
            for (byte x : d) b.append(String.format("%02x", x & 255));
            return b.toString();
        } catch (Exception e) { return Integer.toHexString(s.hashCode()); }
    }

    /** Ouvre une URL en suivant les redirections, y compris http vers https. */
    public static Res open(String url, Map<String, String> headers, String body, int readTimeout) { return open(url, headers, body, readTimeout, body == null ? "GET" : "POST", true, false); }

    /** Adresse du reseau local ou de l'appareil : interdite aux sites, qui ne doivent pas atteindre la box ou les cameras. */
    public static boolean isLocal(String host) {
        try {
            for (InetAddress a : InetAddress.getAllByName(host)) {
                byte[] b = a.getAddress();
                if (a.isLoopbackAddress() || a.isSiteLocalAddress() || a.isLinkLocalAddress() || a.isAnyLocalAddress() || a.isMulticastAddress()) return true;
                if (b.length == 16 && (b[0] & 0xfe) == 0xfc) return true;
                if (b.length == 4 && ((b[0] & 255) == 100 && (b[1] & 0xc0) == 64 || b[0] == 0)) return true;
            }
            return false;
        } catch (UnknownHostException e) { return false; } // la connexion echouera d'elle-meme
    }

    public static Res open(String url, Map<String, String> headers, String body, int readTimeout, String method, boolean follow, boolean publicOnly) {
        Res r = new Res(); r.url = url;
        try {
            for (int hop = 0; hop < 8; hop++) {
                URL u = new URL(r.url);
                String proto = u.getProtocol();
                if (!proto.equals("http") && !proto.equals("https")) throw new IOException("Adresse non prise en charge");
                if (publicOnly && isLocal(u.getHost().replaceAll("[\\[\\]]", ""))) throw new IOException("Adresse locale interdite");
                HttpURLConnection c = (HttpURLConnection) u.openConnection();
                if (ssl != null && c instanceof javax.net.ssl.HttpsURLConnection) ((javax.net.ssl.HttpsURLConnection) c).setSSLSocketFactory(ssl);
                c.setConnectTimeout(12000); c.setReadTimeout(readTimeout);
                c.setInstanceFollowRedirects(false);
                c.setRequestProperty("User-Agent", UA);
                c.setRequestProperty("Accept-Encoding", "gzip");
                if (u.getUserInfo() != null)
                    c.setRequestProperty("Authorization", "Basic " + b64(URLDecoder.decode(u.getUserInfo(), "UTF-8").getBytes("UTF-8")));
                if (headers != null) {
                    boolean sameHost = u.getHost().equalsIgnoreCase(new URL(url).getHost());
                    for (Map.Entry<String, String> e : headers.entrySet()) {
                        String k = e.getKey().toLowerCase(Locale.ROOT);
                        // ne pas transmettre les identifiants a un autre serveur apres redirection
                        if (!sameHost && (k.equals("cookie") || k.equals("authorization"))) continue;
                        c.setRequestProperty(e.getKey(), e.getValue());
                    }
                }
                if (hop == 0 && !method.equals("GET") && body == null) c.setRequestMethod(method);
                if (body != null && hop == 0) {
                    c.setDoOutput(true); c.setRequestMethod(method);
                    OutputStream o = c.getOutputStream(); o.write(body.getBytes("UTF-8")); o.close();
                }
                r.status = c.getResponseCode();
                String loc = c.getHeaderField("Location");
                if (follow && r.status >= 300 && r.status < 400 && r.status != 304 && loc != null) {
                    r.url = new URL(u, loc).toString(); c.disconnect(); continue;
                }
                r.headers = c.getHeaderFields(); r.type = c.getContentType() == null ? "" : c.getContentType();
                InputStream in = r.status >= 400 ? c.getErrorStream() : c.getInputStream();
                if (in == null) in = new ByteArrayInputStream(new byte[0]);
                if ("gzip".equalsIgnoreCase(c.getContentEncoding())) in = new GZIPInputStream(in, 32768);
                r.in = in;
                return r;
            }
            throw new IOException("Trop de redirections");
        } catch (Exception e) {
            r.status = 0; r.error = e.getClass().getSimpleName() + ": " + e.getMessage(); r.in = new ByteArrayInputStream(new byte[0]);
            return r;
        }
    }

    /** Fichier en cache si assez recent, sinon telechargement. En cas de panne reseau, l'ancienne copie sert de secours. */
    public Res fetch(String url, Map<String, String> headers, String body, double cacheHours) {
        if (cacheHours <= 0) return open(url, headers, body, 30000);
        return fetch(url, headers, body, cacheHours, new File(dir, hash(url + "|" + (headers == null ? "" : headers.toString()))));
    }

    private Res fetch(String url, Map<String, String> headers, String body, double cacheHours, File f) {
        synchronized (f.getPath().intern()) {
            if (f.exists() && System.currentTimeMillis() - f.lastModified() < cacheHours * 3600000) return fromFile(f, url);
            // Connexion instable : jusqu'a cinq essais, en reprenant la ou le telechargement s'est arrete.
            File tmp = new File(f.getPath() + ".tmp"); tmp.delete(); Res r = null; boolean plain = false; String type = "";
            for (int n = 0; n < 5; n++) {
                Map<String, String> h = new TreeMap<String, String>(); if (headers != null) h.putAll(headers);
                boolean more = plain && tmp.length() > 0; if (more) { h.put("Range", "bytes=" + tmp.length() + "-"); h.put("Accept-Encoding", "identity"); }
                r = open(url, h, body, 60000);
                if (r.status == 200 || r.status == 206 && more) {
                    if (r.status == 200) type = r.type; boolean gz = false, ranges = false; if (r.headers != null) for (Map.Entry<String, List<String>> e : r.headers.entrySet()) { if ("Content-Encoding".equalsIgnoreCase(e.getKey())) gz = true; if ("Accept-Ranges".equalsIgnoreCase(e.getKey()) && e.getValue().get(0).contains("bytes")) ranges = true; }
                    if (r.status == 200) plain = !gz && ranges;
                    try {
                        long want = -1; if (r.headers != null && !gz) for (Map.Entry<String, List<String>> e : r.headers.entrySet()) if ("Content-Length".equalsIgnoreCase(e.getKey())) try { want = Long.parseLong(e.getValue().get(0).trim()); } catch (NumberFormatException x) { }
                        long before = r.status == 206 ? tmp.length() : 0; copy(r.in, new FileOutputStream(tmp, r.status == 206));
                        if (want >= 0 && tmp.length() - before < want) throw new IOException("interrompu");
                        if (tmp.length() > 0 && tmp.renameTo(f)) { Res x = fromFile(f, r.url); x.type = type; x.headers = r.headers; x.cached = false; return x; }
                    } catch (IOException e) { r.error = "Timeout: " + e.getMessage(); r.status = 0; r.in = new ByteArrayInputStream(new byte[0]); }
                } else if (r.status == 416) { tmp.delete(); plain = false; } else if (r.status >= 400 && r.status < 500) break;
                try { Thread.sleep(700L * (n + 1)); } catch (InterruptedException e) { break; }
            }
            tmp.delete();
            if (r.status != 200 && f.exists()) return fromFile(f, url);
            return r;
        }
    }

    private Res fromFile(File f, String url) {
        Res r = new Res(); r.url = url; r.status = 200; r.cached = true;
        try { r.in = new BufferedInputStream(new FileInputStream(f), 65536); }
        catch (IOException e) { r.status = 0; r.error = e.getMessage(); r.in = new ByteArrayInputStream(new byte[0]); }
        return r;
    }

    public void clear() { File[] l = dir.listFiles(); if (l != null) for (File f : l) f.delete(); }

    /** Premiers octets, pour reconnaitre un flux sans extension. */
    public static byte[] head(InputStream in, int n) throws IOException {
        byte[] b = new byte[n]; int o = 0, k;
        while (o < n && (k = in.read(b, o, n - o)) > 0) o += k;
        return Arrays.copyOf(b, o);
    }

    public static void copy(InputStream in, OutputStream out) throws IOException {
        try { byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) out.write(b, 0, n); }
        finally { in.close(); out.close(); }
    }

    public static String b64(byte[] d) {
        String t = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < d.length; i += 3) {
            int v = (d[i] & 255) << 16 | (i + 1 < d.length ? (d[i + 1] & 255) << 8 : 0) | (i + 2 < d.length ? d[i + 2] & 255 : 0);
            s.append(t.charAt(v >> 18)).append(t.charAt(v >> 12 & 63))
             .append(i + 1 < d.length ? t.charAt(v >> 6 & 63) : '=').append(i + 2 < d.length ? t.charAt(v & 63) : '=');
        }
        return s.toString();
    }

    public static String q(String s) {
        if (s == null) return "null";
        StringBuilder b = new StringBuilder("\"");
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c < 32 || c == 0x2028 || c == 0x2029) b.append(String.format("\\u%04x", (int) c));
            else b.append(c);
        }
        return b.append('"').toString();
    }
}
