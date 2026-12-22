package app.lumora.tv;

import android.content.Intent;
import android.net.*;
import android.os.ParcelFileDescriptor;
import java.io.*;
import java.net.*;
import java.util.concurrent.*;

/** Filtre DNS optionnel de l'appareil. Seules les requetes DNS passent ici ; aucun serveur externe n'est ajoute. */
public class DnsVpnService extends VpnService {
    static volatile boolean running; static volatile AdFilter filter;
    ParcelFileDescriptor fd; Thread th; ExecutorService pool;

    @Override public int onStartCommand(Intent i, int f, int id) {
        if (i != null && "stop".equals(i.getAction())) { shut(); stopSelf(); return START_NOT_STICKY; }
        if (running) return START_STICKY;
        try {
            final InetAddress up = upstream();
            if (filter == null) filter = MainActivity.loadFilter(this);
            Builder b = new Builder().setSession("Lumora - filtre DNS").addAddress("10.111.222.1", 32)
                .addDnsServer("10.111.222.2").addRoute("10.111.222.2", 32).allowBypass().setBlocking(true);
            try { Builder.class.getMethod("setMetered", boolean.class).invoke(b, false); } catch (Exception e) { }
            fd = b.establish(); if (fd == null) { stopSelf(); return START_NOT_STICKY; }
            running = true; pool = Executors.newFixedThreadPool(8);
            final FileInputStream in = new FileInputStream(fd.getFileDescriptor()); final FileOutputStream out = new FileOutputStream(fd.getFileDescriptor());
            th = new Thread("lumora-dns") { @Override public void run() {
                byte[] p = new byte[32767];
                try {
                    while (running) {
                        int n = in.read(p); if (n <= 0 || !DnsPacket.isDns(p, n)) continue;
                        final byte[] pkt = java.util.Arrays.copyOf(p, n);
                        pool.execute(new Runnable() { @Override public void run() { answer(pkt, up, out); } });
                    }
                } catch (Exception e) { }
            } };
            th.start();
        } catch (Exception e) { shut(); stopSelf(); return START_NOT_STICKY; }
        return START_STICKY;
    }
    void answer(byte[] pkt, InetAddress up, FileOutputStream out) {
        DatagramSocket s = null;
        try {
            byte[] q = DnsPacket.query(pkt, pkt.length), r;
            AdFilter f = filter;
            if (f != null && f.block(DnsPacket.name(q), null)) r = DnsPacket.deny(q);
            else {
                s = new DatagramSocket(); protect(s); s.setSoTimeout(5000);
                s.send(new DatagramPacket(q, q.length, up, 53));
                byte[] b = new byte[4096]; DatagramPacket d = new DatagramPacket(b, b.length); s.receive(d);
                r = java.util.Arrays.copyOf(b, d.getLength());
            }
            synchronized (out) { out.write(DnsPacket.wrap(pkt, r)); }
        } catch (Exception e) { } finally { if (s != null) s.close(); }
    }
    /** DNS deja utilise par l'appareil (box, operateur), sinon Quad9. */
    InetAddress upstream() throws Exception {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
        Network n = cm.getActiveNetwork(); LinkProperties l = n == null ? null : cm.getLinkProperties(n);
        if (l != null) for (InetAddress a : l.getDnsServers()) if (a instanceof Inet4Address && !a.getHostAddress().startsWith("10.111.222.")) return a;
        return InetAddress.getByName("9.9.9.9");
    }
    void shut() { running = false; try { if (fd != null) fd.close(); } catch (IOException e) { } fd = null; if (pool != null) pool.shutdownNow(); }
    @Override public void onRevoke() { shut(); stopSelf(); }
    @Override public void onDestroy() { shut(); super.onDestroy(); }
}
