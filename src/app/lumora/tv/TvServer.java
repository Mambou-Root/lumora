package app.lumora.tv;

import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;

/** Petit serveur local : page telecommande + /api. L'appairage et les droits sont verifies par l'interface (remote-host.js). */
public class TvServer {
    public interface Host { String api(String body, String ip); InputStream asset(String name) throws IOException; String name(); }
    static final int UDP = 8788;
    final Host host; ServerSocket ss; DatagramSocket ds; public int port;
    final ExecutorService pool = new ThreadPoolExecutor(1, 12, 30, TimeUnit.SECONDS, new SynchronousQueue<Runnable>(), new ThreadPoolExecutor.DiscardPolicy());

    public TvServer(Host h) { host = h; }

    public synchronized boolean start() {
        if (ss != null) return true;
        for (int p = 8787; p < 8800 && ss == null; p++) {
            if (p == UDP) continue;
            try { ss = new ServerSocket(p, 20); port = p; } catch (IOException e) { ss = null; }
        }
        if (ss == null) return false;
        final ServerSocket s = ss;
        Thread t = new Thread("lumora-http") { @Override public void run() {
            while (!s.isClosed()) try {
                final Socket c = s.accept();
                pool.execute(new Runnable() { @Override public void run() { serve(c); } });
            } catch (IOException e) { if (s.isClosed()) return; }
        } };
        t.setDaemon(true); t.start();
        try {
            ds = new DatagramSocket(null); ds.setReuseAddress(true); ds.bind(new InetSocketAddress(UDP));
            final DatagramSocket d = ds;
            Thread u = new Thread("lumora-udp") { @Override public void run() {
                byte[] b = new byte[256];
                while (!d.isClosed()) try {
                    DatagramPacket p = new DatagramPacket(b, b.length); d.receive(p);
                    if (!new String(p.getData(), 0, p.getLength(), "UTF-8").equals("LUMORA?")) continue;
                    byte[] r = ("LUMORA!" + port + "|" + host.name()).getBytes("UTF-8");
                    d.send(new DatagramPacket(r, r.length, p.getSocketAddress()));
                } catch (IOException e) { if (d.isClosed()) return; }
            } };
            u.setDaemon(true); u.start();
        } catch (IOException e) { ds = null; }
        return true;
    }

    public synchronized void stop() {
        try { if (ss != null) ss.close(); } catch (IOException e) { }
        if (ds != null) ds.close(); ss = null; ds = null;
    }

    static String line(InputStream in) throws IOException {
        StringBuilder b = new StringBuilder(); int c;
        while ((c = in.read()) >= 0 && c != '\n') { if (c != '\r') b.append((char) c); if (b.length() > 8192) throw new IOException("ligne trop longue"); }
        return b.toString();
    }

    void serve(Socket c) {
        try {
            c.setSoTimeout(15000); c.setTcpNoDelay(true);
            InputStream in = new BufferedInputStream(c.getInputStream()); OutputStream out = new BufferedOutputStream(c.getOutputStream());
            for (int k = 0; k < 2000; k++) { // connexions persistantes : la telecommande reste reactive
                String req = line(in); if (req.isEmpty()) return;
                String[] p = req.split(" "); if (p.length < 2) return;
                int len = 0; String l;
                while (!(l = line(in)).isEmpty()) if (l.toLowerCase(Locale.ROOT).startsWith("content-length:")) len = Integer.parseInt(l.substring(15).trim());
                if (len < 0 || len > 8 << 20) { send(out, 413, "text/plain", new byte[0]); return; }
                byte[] body = Net.head(in, len);
                String path = p[1]; int q = path.indexOf('?'); if (q >= 0) path = path.substring(0, q);
                if (p[0].equals("POST") && path.equals("/api")) {
                    String r = host.api(new String(body, "UTF-8"), c.getInetAddress().getHostAddress());
                    send(out, 200, "application/json; charset=utf-8", r.getBytes("UTF-8"));
                } else if (p[0].equals("GET") && (path.equals("/") || path.equals("/remote.js") || path.equals("/remote.css") || path.equals("/logo.svg"))) {
                    String n = path.equals("/") ? "remote.html" : path.substring(1);
                    ByteArrayOutputStream o = new ByteArrayOutputStream(); Net.copy(host.asset(n), o);
                    send(out, 200, n.endsWith("js") ? "text/javascript; charset=utf-8" : n.endsWith("css") ? "text/css; charset=utf-8" : n.endsWith("svg") ? "image/svg+xml" : "text/html; charset=utf-8", o.toByteArray());
                } else send(out, 404, "text/plain", "404".getBytes());
            }
        } catch (Exception e) { /* client parti */ }
        finally { try { c.close(); } catch (IOException e) { } }
    }

    static void send(OutputStream o, int code, String type, byte[] b) throws IOException {
        o.write(("HTTP/1.1 " + code + (code == 200 ? " OK" : " Erreur") + "\r\nContent-Type: " + type + "\r\nContent-Length: " + b.length
            + "\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: keep-alive\r\n\r\n").getBytes("UTF-8"));
        o.write(b); o.flush();
    }

    public static List<InetAddress[]> nets() {
        List<InetAddress[]> r = new ArrayList<InetAddress[]>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback() || n.getName().startsWith("tun") || n.getName().startsWith("rmnet")) continue;
                for (InterfaceAddress a : n.getInterfaceAddresses())
                    if (a.getAddress() instanceof Inet4Address && a.getAddress().isSiteLocalAddress()) r.add(new InetAddress[]{a.getAddress(), a.getBroadcast()});
            }
        } catch (Exception e) { }
        return r;
    }

    /** Cherche les TV Lumora du reseau local. Renvoie un tableau JSON. */
    public static String discover(int ms) {
        Map<String, String> found = new LinkedHashMap<String, String>();
        DatagramSocket d = null;
        try {
            d = new DatagramSocket(); d.setBroadcast(true); d.setSoTimeout(300);
            byte[] m = "LUMORA?".getBytes("UTF-8"); long end = System.currentTimeMillis() + ms, next = 0;
            byte[] b = new byte[256];
            while (System.currentTimeMillis() < end) {
                if (System.currentTimeMillis() > next) {
                    next = System.currentTimeMillis() + 700;
                    List<InetAddress> to = new ArrayList<InetAddress>(); to.add(InetAddress.getByName("255.255.255.255"));
                    for (InetAddress[] n : nets()) if (n[1] != null) to.add(n[1]);
                    for (InetAddress a : to) try { d.send(new DatagramPacket(m, m.length, a, UDP)); } catch (IOException e) { }
                }
                try {
                    DatagramPacket p = new DatagramPacket(b, b.length); d.receive(p);
                    String s = new String(p.getData(), 0, p.getLength(), "UTF-8"); int i = s.indexOf('|');
                    if (s.startsWith("LUMORA!") && i > 0) found.put("http://" + p.getAddress().getHostAddress() + ":" + Integer.parseInt(s.substring(7, i)), s.substring(i + 1));
                } catch (SocketTimeoutException e) { }
            }
        } catch (Exception e) { } finally { if (d != null) d.close(); }
        StringBuilder s = new StringBuilder("[");
        for (Map.Entry<String, String> e : found.entrySet()) { if (s.length() > 1) s.append(','); s.append("{\"base\":").append(Net.q(e.getKey())).append(",\"name\":").append(Net.q(e.getValue())).append('}'); }
        return s.append(']').toString();
    }
}
