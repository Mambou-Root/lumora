package app.lumora.tv;

/** Paquets IPv4/UDP/DNS minimaux pour le filtre DNS de l'appareil. */
public class DnsPacket {
    public static boolean isDns(byte[] p, int n) {
        if (n < 40 || (p[0] >> 4 & 15) != 4 || p[9] != 17) return false;
        int ihl = (p[0] & 15) * 4;
        return n >= ihl + 8 + 12 && ((p[ihl + 2] & 255) << 8 | p[ihl + 3] & 255) == 53;
    }
    public static byte[] query(byte[] p, int n) {
        int o = (p[0] & 15) * 4 + 8; byte[] q = new byte[n - o]; System.arraycopy(p, o, q, 0, q.length); return q;
    }
    public static String name(byte[] q) {
        StringBuilder s = new StringBuilder(); int i = 12;
        while (i < q.length) {
            int l = q[i] & 255; if (l == 0) return s.toString(); if (l > 63 || i + l >= q.length) return "";
            if (s.length() > 0) s.append('.');
            for (int k = 1; k <= l; k++) s.append((char) (q[i + k] & 255));
            i += l + 1;
        }
        return "";
    }
    /** Reponse NXDOMAIN : le domaine bloque "n'existe pas". */
    public static byte[] deny(byte[] q) {
        int i = 12; while (i < q.length && q[i] != 0) i += (q[i] & 255) + 1;
        int end = Math.min(q.length, i + 5); byte[] r = new byte[end]; System.arraycopy(q, 0, r, 0, end);
        r[2] = (byte) (0x80 | q[2] & 1); r[3] = (byte) 0x83; r[4] = 0; r[5] = 1;
        for (int k = 6; k < 12; k++) r[k] = 0;
        return r;
    }
    /** Emballe une reponse DNS en inversant source et destination du paquet d'origine. */
    public static byte[] wrap(byte[] req, byte[] dns) {
        int ihl = (req[0] & 15) * 4, len = 28 + dns.length; byte[] r = new byte[len];
        r[0] = 0x45; r[2] = (byte) (len >> 8); r[3] = (byte) len; r[6] = 0x40; r[8] = 64; r[9] = 17;
        System.arraycopy(req, 16, r, 12, 4); System.arraycopy(req, 12, r, 16, 4);
        int c = sum(r, 0, 20, 0); r[10] = (byte) (c >> 8); r[11] = (byte) c;
        r[20] = req[ihl + 2]; r[21] = req[ihl + 3]; r[22] = req[ihl]; r[23] = req[ihl + 1];
        int ul = 8 + dns.length; r[24] = (byte) (ul >> 8); r[25] = (byte) ul;
        System.arraycopy(dns, 0, r, 28, dns.length);
        int ph = 17 + ul; for (int i = 12; i < 20; i += 2) ph += (r[i] & 255) << 8 | r[i + 1] & 255;
        c = sum(r, 20, ul, ph); if (c == 0) c = 0xffff; r[26] = (byte) (c >> 8); r[27] = (byte) c;
        return r;
    }
    static int sum(byte[] b, int o, int n, int s) {
        for (int i = 0; i < n; i += 2) s += (b[o + i] & 255) << 8 | (i + 1 < n ? b[o + i + 1] & 255 : 0);
        while (s >> 16 != 0) s = (s & 0xffff) + (s >> 16);
        return ~s & 0xffff;
    }
}
