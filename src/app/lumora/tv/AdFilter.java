package app.lumora.tv;

import java.io.*;
import java.util.*;

/** Filtre par domaine. Les domaines sont gardes sous forme d'empreintes 64 bits triees : 100 000 domaines = 800 Ko. */
public class AdFilter {
    private volatile long[] list = new long[0];
    private final Set<String> allow = Collections.synchronizedSet(new HashSet<String>());
    private final Set<String> extra = Collections.synchronizedSet(new HashSet<String>());
    public volatile boolean on = true;
    public volatile int blocked = 0;
    public final LinkedList<String> log = new LinkedList<String>();
    public volatile boolean logOn = false;

    static long h(String s, int from) {
        long x = 0xcbf29ce484222325L;
        for (int i = from; i < s.length(); i++) { x ^= s.charAt(i); x *= 0x100000001b3L; }
        return x;
    }

    /** Accepte un fichier hosts ("0.0.0.0 pub.com") ou un domaine par ligne. Renvoie le nombre de domaines. */
    public int load(InputStream in) throws IOException {
        long[] a = new long[131072]; int n = 0;
        BufferedReader r = new BufferedReader(new InputStreamReader(in, "UTF-8"), 65536);
        String s;
        try {
            while ((s = r.readLine()) != null) {
                int c = s.indexOf('#'); if (c >= 0) s = s.substring(0, c);
                s = s.trim(); if (s.isEmpty()) continue;
                int sp = Math.max(s.lastIndexOf(' '), s.lastIndexOf('\t')); if (sp >= 0) s = s.substring(sp + 1);
                s = s.toLowerCase(Locale.ROOT);
                if (s.indexOf('.') < 0 || s.equals("0.0.0.0") || s.startsWith("127.") || s.equals("localhost.localdomain")) continue;
                if (n == a.length) a = Arrays.copyOf(a, n * 2);
                a[n++] = h(s, 0);
            }
        } finally { r.close(); }
        if (n < 100) return 0; // liste vide ou page d'erreur : on garde l'ancienne
        a = Arrays.copyOf(a, n); Arrays.sort(a); list = a;
        return n;
    }

    public int size() { return list.length; }

    public void rules(Collection<String> allowed, Collection<String> more) {
        allow.clear(); allow.addAll(allowed); extra.clear(); extra.addAll(more);
    }

    static boolean in(Set<String> set, String host) {
        if (set.isEmpty()) return false;
        String p = host;
        while (true) { if (set.contains(p)) return true; int i = p.indexOf('.'); if (i < 0) return false; p = p.substring(i + 1); }
    }

    public boolean match(String host) {
        if (host == null || host.isEmpty()) return false;
        host = host.toLowerCase(Locale.ROOT);
        if (in(allow, host)) return false;
        if (in(extra, host)) return true;
        long[] l = list; int i = 0;
        while (i >= 0) {
            if (host.indexOf('.', i) < 0) break; // ne jamais tester le TLD seul
            if (Arrays.binarySearch(l, h(host, i)) >= 0) return true;
            int d = host.indexOf('.', i); i = d < 0 ? -1 : d + 1;
        }
        return false;
    }

    /** @param page site visite : s'il est autorise par l'utilisateur, rien n'y est bloque. */
    public boolean block(String host, String page) {
        if (!on || (page != null && in(allow, page.toLowerCase(Locale.ROOT))) || !match(host)) return false;
        blocked++;
        if (logOn) synchronized (log) { log.addFirst(host); if (log.size() > 200) log.removeLast(); }
        return true;
    }
}
