package app.lumora.tv;

import java.io.InputStream;
import java.security.KeyStore;
import java.security.cert.*;
import javax.net.ssl.*;

/** Android 6 et 7 ignorent des autorites de certification recentes (Let's Encrypt, Google). On ajoute ces racines publiques
 *  a celles du systeme. La verification reste complete : chaine, dates et nom du serveur. */
class Tls {
    static X509TrustManager tm(KeyStore k) throws Exception {
        TrustManagerFactory f = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm()); f.init(k);
        for (TrustManager t : f.getTrustManagers()) if (t instanceof X509TrustManager) return (X509TrustManager) t;
        throw new IllegalStateException();
    }
    static SSLSocketFactory with(InputStream pem) throws Exception {
        KeyStore k = KeyStore.getInstance(KeyStore.getDefaultType()); k.load(null, null); int i = 0;
        for (Certificate c : CertificateFactory.getInstance("X.509").generateCertificates(pem)) k.setCertificateEntry("r" + i++, c);
        final X509TrustManager sys = tm(null), more = tm(k);
        X509TrustManager both = new X509TrustManager() {
            @Override public void checkClientTrusted(X509Certificate[] c, String a) throws CertificateException { sys.checkClientTrusted(c, a); }
            @Override public void checkServerTrusted(X509Certificate[] c, String a) throws CertificateException {
                try { sys.checkServerTrusted(c, a); } catch (CertificateException e) { more.checkServerTrusted(c, a); }
            }
            @Override public X509Certificate[] getAcceptedIssuers() { return sys.getAcceptedIssuers(); }
        };
        SSLContext x = SSLContext.getInstance("TLS"); x.init(null, new TrustManager[]{both}, null); return x.getSocketFactory();
    }
}
