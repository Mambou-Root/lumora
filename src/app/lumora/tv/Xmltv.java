package app.lumora.tv;

import java.io.*;
import java.util.*;
import java.util.zip.GZIPInputStream;
import javax.xml.parsers.SAXParserFactory;
import org.xml.sax.*;
import org.xml.sax.helpers.DefaultHandler;

/** Lecture en continu d'un guide XMLTV (meme tres gros), limitee a une fenetre de temps. */
public class Xmltv {
    static class Stop extends SAXException { Stop() { super("fin"); } }

    /** Sortie : {"c":{id:[noms]},"p":{id:[[debut,fin,titre,desc],...]}} (secondes epoch). */
    public static void convert(InputStream raw, final long from, final long to, final String only, Writer out) throws Exception {
        BufferedInputStream bin = new BufferedInputStream(raw, 65536);
        bin.mark(4); int a = bin.read(), b = bin.read(); bin.reset();
        InputStream in = a == 0x1f && b == 0x8b ? new GZIPInputStream(bin, 65536) : bin;
        final Map<String, List<String>> chans = new LinkedHashMap<String, List<String>>();
        final Map<String, StringBuilder> progs = new LinkedHashMap<String, StringBuilder>();
        DefaultHandler h = new DefaultHandler() {
            String ch, el; long s, e; boolean keep; StringBuilder txt = new StringBuilder(); String title, desc;
            @Override public InputSource resolveEntity(String p, String sys) { return new InputSource(new StringReader("")); }
            @Override public void startElement(String u, String l, String q, Attributes at) {
                txt.setLength(0); el = q;
                if (q.equals("channel")) { ch = id(at.getValue("id")); if (!chans.containsKey(ch)) chans.put(ch, new ArrayList<String>()); }
                else if (q.equals("programme")) {
                    ch = id(at.getValue("channel")); s = time(at.getValue("start")); e = time(at.getValue("stop"));
                    if (e <= 0) e = s + 3600;
                    keep = s > 0 && e > from && s < to && (only == null || only.equals(ch)); title = desc = null;
                }
            }
            @Override public void characters(char[] c, int o, int n) { if (txt.length() < 600) txt.append(c, o, n); }
            @Override public void endElement(String u, String l, String q) {
                if (q.equals("display-name") && ch != null) { List<String> n = chans.get(ch); if (n != null && n.size() < 4) n.add(txt.toString().trim()); }
                else if (q.equals("title") && title == null) title = txt.toString().trim();
                else if (q.equals("desc") && desc == null) desc = txt.toString().trim();
                else if (q.equals("programme") && keep) {
                    StringBuilder p = progs.get(ch);
                    if (p == null) progs.put(ch, p = new StringBuilder()); else p.append(',');
                    if (desc != null && desc.length() > 260) desc = desc.substring(0, 257) + "...";
                    p.append('[').append(s).append(',').append(e).append(',').append(Net.q(title == null ? "" : title)).append(',').append(Net.q(desc == null ? "" : desc)).append(']');
                }
                txt.setLength(0);
            }
        };
        try {
            SAXParserFactory f = SAXParserFactory.newInstance();
            f.setValidating(false);
            f.newSAXParser().parse(in, h);
        } catch (SAXException ex) { if (progs.isEmpty()) throw ex; /* guide tronque : on garde ce qui est lu */ }
        out.write("{\"c\":{"); boolean first = true;
        for (Map.Entry<String, List<String>> e : chans.entrySet()) {
            if (!progs.containsKey(e.getKey())) continue;
            if (!first) out.write(','); first = false;
            out.write(Net.q(e.getKey())); out.write(":[");
            for (int i = 0; i < e.getValue().size(); i++) { if (i > 0) out.write(','); out.write(Net.q(e.getValue().get(i))); }
            out.write(']');
        }
        out.write("},\"p\":{"); first = true;
        for (Map.Entry<String, StringBuilder> e : progs.entrySet()) {
            if (!first) out.write(','); first = false;
            out.write(Net.q(e.getKey())); out.write(":["); out.append(e.getValue()); out.write(']');
        }
        out.write("}}"); out.flush();
    }

    static String id(String s) { return s == null ? "" : s.trim().toLowerCase(Locale.ROOT); }

    /** "20261221203000 +0100" vers secondes epoch. */
    static long time(String s) {
        if (s == null || s.length() < 12) return 0;
        try {
            int y = Integer.parseInt(s.substring(0, 4)), mo = Integer.parseInt(s.substring(4, 6)), d = Integer.parseInt(s.substring(6, 8)),
                hh = Integer.parseInt(s.substring(8, 10)), mm = Integer.parseInt(s.substring(10, 12));
            int sec = s.length() >= 14 && Character.isDigit(s.charAt(12)) ? Integer.parseInt(s.substring(12, 14)) : 0;
            long yy = mo <= 2 ? y - 1 : y; long era = yy / 400, yoe = yy - era * 400;
            long doy = (153 * (mo + (mo > 2 ? -3 : 9)) + 2) / 5 + d - 1, doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
            long t = (era * 146097 + doe - 719468) * 86400 + hh * 3600 + mm * 60 + sec;
            int i = s.indexOf('+'); if (i < 0) i = s.indexOf('-');
            if (i > 0 && s.length() >= i + 5) {
                int off = Integer.parseInt(s.substring(i + 1, i + 3)) * 3600 + Integer.parseInt(s.substring(i + 3, i + 5)) * 60;
                t -= s.charAt(i) == '+' ? off : -off;
            }
            return t;
        } catch (Exception e) { return 0; }
    }
}
