package app.lumora.tv;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Mise a jour de Lumora depuis GitHub : telechargement reprenable (connexions faibles) puis verification de l'empreinte SHA-256. */
public class Updater {
    public interface Progress { void at(long done, long total); }

    /** Telecharge url dans f en reprenant un fichier partiel. Renvoie null si tout va bien, sinon le motif en clair. */
    public static String get(String url, File f, String sha, Progress p) {
        String last = null;
        for (int t = 0; t < 6; t++) {
            long have = f.exists() ? f.length() : 0;
            Map<String, String> h = new HashMap<String, String>();
            h.put("Accept-Encoding", "identity"); // tailles exactes, reprise possible
            if (have > 0) h.put("Range", "bytes=" + have + "-");
            Net.Res r = Net.open(url, h, null, 30000);
            if (r.status == 416 && have > 0) break; // deja complet
            if (r.in == null || (r.status != 200 && r.status != 206)) {
                last = r.error != null ? r.error : "le serveur répond " + r.status;
                if (r.status == 404) return "Fichier introuvable sur GitHub (" + r.status + ")";
                pause(t); continue;
            }
            boolean append = have > 0 && r.status == 206;
            long total = -1; String cl = header(r, "Content-Length");
            if (cl != null) try { total = Long.parseLong(cl.trim()) + (append ? have : 0); } catch (NumberFormatException e) { }
            long done = append ? have : 0; long tick = 0;
            OutputStream o = null;
            try {
                o = new FileOutputStream(f, append); byte[] b = new byte[65536]; int n;
                while ((n = r.in.read(b)) > 0) {
                    o.write(b, 0, n); done += n;
                    if (p != null && System.currentTimeMillis() - tick > 250) { tick = System.currentTimeMillis(); p.at(done, total); }
                }
                o.close(); o = null; r.in.close();
                if (p != null) p.at(done, total);
                if (total > 0 && done < total) { last = "téléchargement incomplet"; pause(t); continue; }
                last = null; break;
            } catch (IOException e) {
                last = "connexion coupée";
                try { if (o != null) o.close(); r.in.close(); } catch (IOException x) { }
                pause(t);
            }
        }
        if (last != null) return "Téléchargement impossible : " + last;
        String got = sha256(f);
        if (sha != null && sha.length() > 0 && !sha.equalsIgnoreCase(got)) { f.delete(); return "Fichier incomplet ou modifié (empreinte différente). Si la mise à jour vient d'être publiée, réessaie dans quelques minutes."; }
        return null;
    }

    public static String sha256(File f) {
        InputStream in = null;
        try {
            MessageDigest d = MessageDigest.getInstance("SHA-256"); in = new FileInputStream(f); byte[] b = new byte[65536]; int n;
            while ((n = in.read(b)) > 0) d.update(b, 0, n);
            StringBuilder s = new StringBuilder(); for (byte x : d.digest()) s.append(String.format("%02x", x & 255)); return s.toString();
        } catch (Exception e) { return ""; } finally { try { if (in != null) in.close(); } catch (IOException e) { } }
    }

    static String header(Net.Res r, String k) {
        if (r.headers == null) return null;
        for (Map.Entry<String, List<String>> e : r.headers.entrySet()) if (e.getKey() != null && e.getKey().equalsIgnoreCase(k) && !e.getValue().isEmpty()) return e.getValue().get(0);
        return null;
    }

    static void pause(int t) { try { Thread.sleep(1500L * (t + 1)); } catch (InterruptedException e) { } }
}
