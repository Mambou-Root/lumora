import app.lumora.tv.*; import java.io.*;
/** Telechargement de mise a jour : complet, reprise apres coupure, empreinte fausse, fichier absent. */
public class MajTest {
  public static void main(String[] a) throws Exception {
    String U="http://127.0.0.1:9001/media/a.mp4", S="e959946af34da534e0f402d9396e0c625831680ab1b80503a7d49c689acc113f"; File f=File.createTempFile("maj",".apk"); f.delete(); final long[] calls={0};
    String r=Updater.get(U,f,S,new Updater.Progress(){public void at(long d,long t){calls[0]++;}});
    System.out.println("complet : "+(r==null?"ok":r)+", "+f.length()+" octets, progression appelee "+calls[0]+" fois, empreinte "+(Updater.sha256(f).equals(S)?"juste":"FAUSSE"));
    RandomAccessFile x=new RandomAccessFile(f,"rw"); x.setLength(300000); x.close();
    r=Updater.get(U,f,S,null); System.out.println("reprise apres coupure a 300 Ko : "+(r==null?"ok":r)+", "+f.length()+" octets, empreinte "+(Updater.sha256(f).equals(S)?"juste":"FAUSSE"));
    f.delete(); r=Updater.get(U,f,"00"+S.substring(2),null); System.out.println("empreinte fausse : "+r+" | fichier supprime : "+!f.exists());
    r=Updater.get("http://127.0.0.1:9001/rien.apk",f,S,null); System.out.println("fichier absent : "+r);
  }
}
