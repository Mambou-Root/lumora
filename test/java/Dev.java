import app.lumora.tv.*; import com.sun.net.httpserver.*; import java.io.*; import java.net.*; import java.nio.file.*; import java.util.*; import java.util.concurrent.*;
/** Sert l'interface et execute le VRAI code Java de l'app (Net, Xmltv, TvServer). */
public class Dev {
  static Map<String,SynchronousQueue<String>> W=new ConcurrentHashMap<>(); static Queue<String> Q=new ConcurrentLinkedQueue<>();
  static Map<String,String> q(URI u){Map<String,String> m=new HashMap<>();String s=u.getRawQuery();if(s!=null)for(String p:s.split("&")){int i=p.indexOf('=');try{m.put(p.substring(0,i),URLDecoder.decode(p.substring(i+1),"UTF-8"));}catch(Exception e){}}return m;}
  public static void main(String[] a) throws Exception {
    Path www=Paths.get(a[0]),test=Paths.get(a[1]); Net net=new Net(Files.createTempDirectory("lum").toFile(),Files.createTempDirectory("lumk").toFile());
    TvServer t=new TvServer(new TvServer.Host(){public String api(String b,String ip){String id=UUID.randomUUID().toString();SynchronousQueue<String> s=new SynchronousQueue<>();W.put(id,s);Q.add("{\"id\":\""+id+"\",\"body\":"+Net.q(b)+",\"ip\":\""+ip+"\"}");try{String r=s.poll(12,TimeUnit.SECONDS);return r==null?"{\"error\":\"delai\"}":r;}catch(Exception e){return "{}";}}public InputStream asset(String n)throws IOException{return Files.newInputStream(www.resolve(n));}public String name(){return "TV Salon";}});
    System.out.println("tv "+t.start()+" "+t.port);
    HttpServer s=HttpServer.create(new InetSocketAddress("127.0.0.1",9000),50); s.setExecutor(Executors.newCachedThreadPool());
    s.createContext("/",x->{try{String p=x.getRequestURI().getPath();Map<String,String> m=q(x.getRequestURI());byte[] b;String ty="text/plain; charset=utf-8";
      if(p.equals("/dev/reply")){SynchronousQueue<String> z=W.get(m.get("id"));if(z!=null)z.offer(new String(x.getRequestBody().readAllBytes(),"UTF-8"),1,TimeUnit.SECONDS);b=new byte[0];}
      else if(p.equals("/dev/poll")){StringBuilder o=new StringBuilder("[");String e;while((e=Q.poll())!=null){if(o.length()>1)o.append(',');o.append(e);}b=o.append("]").toString().getBytes("UTF-8");}
      else if(p.equals("/dev/purge")){net.clear();b="vide".getBytes();}
      else if(p.equals("/dev/forget")){net.forget(m.get("sid"));b="ok".getBytes();}
      else if(p.startsWith("/dev/")){Map<String,String> h=new TreeMap<>();if(m.get("h")!=null){java.util.regex.Matcher k=java.util.regex.Pattern.compile("\"([^\"]+)\":\"((?:[^\"\\\\]|\\\\.)*)\"").matcher(m.get("h"));while(k.find())h.put(k.group(1),k.group(2));}
        double c=m.get("c")==null?0:Double.parseDouble(m.get("c"));ByteArrayOutputStream o=new ByteArrayOutputStream();Net.Res r;byte[] body;
        if(p.endsWith("probe")){r=Net.open(m.get("u"),h,null,12000);body=Net.b64(Net.head(r.in,2048)).getBytes();r.in.close();}
        else{r=net.fetch(m.get("u"),h,m.get("b"),c,m.get("k"));if(p.endsWith("epg")&&r.status==200){StringWriter w=new StringWriter();Xmltv.convert(r.in,(long)Double.parseDouble(m.get("f")),(long)Double.parseDouble(m.get("t")),m.get("ch"),w);body=w.toString().getBytes("UTF-8");}else body=r.in.readAllBytes();}
        o.write(("{\"status\":"+r.status+",\"type\":"+Net.q(r.type)+",\"url\":"+Net.q(r.url)+",\"cached\":"+r.cached+",\"error\":"+Net.q(r.error)+"}\n").getBytes("UTF-8"));o.write(body);b=o.toByteArray();}
      else{Path f=p.equals("/site/mhub.js")?test.resolve("mhub-stub.js"):p.startsWith("/site/")?test.resolve(p.substring(1)):p.equals("/dev-bridge.js")?test.resolve("dev-bridge.js"):www.resolve(p.equals("/")?"index.html":p.substring(1));if(!Files.exists(f)){x.sendResponseHeaders(404,-1);return;}b=Files.readAllBytes(f);if(p.equals("/"))b=new String(b,"UTF-8").replace("<script>document.write(","<script src=\"dev-bridge.js\"></script><script>document.write(").getBytes("UTF-8");ty=f.toString().endsWith("html")||p.equals("/")?"text/html; charset=utf-8":p.endsWith("js")?"text/javascript; charset=utf-8":p.endsWith("css")?"text/css":p.endsWith("svg")?"image/svg+xml":ty;}
      x.getResponseHeaders().set("Content-Type",ty);x.getResponseHeaders().set("Cache-Control",p.startsWith("/lib/")?"max-age=9999":"no-store");x.sendResponseHeaders(200,b.length==0?-1:b.length);if(b.length>0)x.getResponseBody().write(b);}catch(Exception e){System.out.println("ERR "+x.getRequestURI()+" "+e);x.sendResponseHeaders(500,-1);}finally{x.close();}});
    s.start(); System.out.println("pret"); Thread.sleep(Long.MAX_VALUE);
  }
}
