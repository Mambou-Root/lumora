package app.lumora.tv;

import android.app.Activity;
import android.media.*;
import android.net.Uri;
import android.view.*;
import android.widget.FrameLayout;
import java.util.*;

/** Moteur de secours : lecteur materiel d'Android, affiche derriere l'interface transparente. */
class NativePlayer implements SurfaceHolder.Callback {
    final Activity act; final SurfaceView view; MediaPlayer mp; SurfaceHolder holder;
    String url; Map<String, String> headers; int startAt;
    volatile boolean ready, ended, buffering; volatile String err = ""; int vw, vh, buf; String aspect = "fit"; float speed = 1;

    NativePlayer(Activity a, FrameLayout root) {
        act = a; view = new SurfaceView(a); view.getHolder().addCallback(this); view.setVisibility(View.GONE);
        root.addView(view, 0, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
    }
    @Override public void surfaceCreated(SurfaceHolder h) { holder = h; if (mp != null) mp.setDisplay(h); else if (url != null) start(); }
    @Override public void surfaceChanged(SurfaceHolder h, int f, int w, int hh) { }
    @Override public void surfaceDestroyed(SurfaceHolder h) { holder = null; if (mp != null) try { mp.setDisplay(null); } catch (Exception e) { } }

    void open(String u, Map<String, String> h, int sec) {
        close(); url = u; headers = h; startAt = sec; err = ""; buffering = true;
        if (view.getVisibility() == View.VISIBLE && holder != null) start(); else view.setVisibility(View.VISIBLE);
    }
    private void start() {
        ready = ended = false;
        try {
            final MediaPlayer m = new MediaPlayer(); mp = m;
            m.setDisplay(holder); m.setScreenOnWhilePlaying(true);
            m.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MOVIE).build());
            m.setOnPreparedListener(new MediaPlayer.OnPreparedListener() { @Override public void onPrepared(MediaPlayer x) {
                if (x != mp) return; ready = true; buffering = false; if (startAt > 0) x.seekTo(startAt * 1000); x.start();
            } });
            m.setOnErrorListener(new MediaPlayer.OnErrorListener() { @Override public boolean onError(MediaPlayer x, int w, int e) {
                if (x == mp) { err = "Lecteur Android : erreur " + w + "/" + e; ready = false; } return true;
            } });
            m.setOnCompletionListener(new MediaPlayer.OnCompletionListener() { @Override public void onCompletion(MediaPlayer x) { if (x == mp && err.isEmpty()) ended = true; } });
            m.setOnInfoListener(new MediaPlayer.OnInfoListener() { @Override public boolean onInfo(MediaPlayer x, int w, int e) {
                if (w == MediaPlayer.MEDIA_INFO_BUFFERING_START) buffering = true;
                if (w == MediaPlayer.MEDIA_INFO_BUFFERING_END || w == MediaPlayer.MEDIA_INFO_VIDEO_RENDERING_START) buffering = false;
                return false;
            } });
            m.setOnBufferingUpdateListener(new MediaPlayer.OnBufferingUpdateListener() { @Override public void onBufferingUpdate(MediaPlayer x, int p) { buf = p; } });
            m.setOnVideoSizeChangedListener(new MediaPlayer.OnVideoSizeChangedListener() { @Override public void onVideoSizeChanged(MediaPlayer x, int w, int h) { vw = w; vh = h; size(); } });
            m.setDataSource(act, Uri.parse(url), headers);
            m.prepareAsync();
        } catch (Exception e) { err = "Lecteur Android : " + e.getMessage(); }
    }
    void size() {
        View p = (View) view.getParent(); int W = p.getWidth(), H = p.getHeight(); if (vw == 0 || vh == 0 || W == 0) return;
        int w = W, h = H; float r = (float) vw / vh;
        if (aspect.equals("fit")) { if ((float) W / H > r) w = Math.round(H * r); else h = Math.round(W / r); }
        else if (aspect.equals("zoom")) { if ((float) W / H > r) h = Math.round(W / r); else w = Math.round(H * r); }
        view.setLayoutParams(new FrameLayout.LayoutParams(w, h, Gravity.CENTER));
    }
    void close() { url = null; ready = false; ended = false; vw = vh = 0; MediaPlayer m = mp; mp = null; if (m != null) try { m.reset(); m.release(); } catch (Exception e) { } }
    void hide() { close(); view.setVisibility(View.GONE); }

    void cmd(String c, String a) {
        try {
            if (c.equals("close")) { hide(); return; }
            if (c.equals("aspect")) { aspect = a; size(); return; }
            if (mp == null || !ready) return;
            if (c.equals("play")) { ended = false; mp.start(); }
            else if (c.equals("pause")) mp.pause();
            else if (c.equals("seek")) { ended = false; mp.seekTo((int) (Double.parseDouble(a) * 1000)); }
            else if (c.equals("track")) mp.selectTrack(Integer.parseInt(a));
            else if (c.equals("rate")) mp.setPlaybackParams(mp.getPlaybackParams().setSpeed(Float.parseFloat(a)));
        } catch (Exception e) { /* commande arrivee trop tot */ }
    }
    String state() {
        MediaPlayer m = mp; int pos = 0, dur = 0; boolean pl = false; StringBuilder tr = new StringBuilder("[");
        if (m != null && ready) try {
            pos = m.getCurrentPosition(); dur = m.getDuration(); pl = m.isPlaying();
            MediaPlayer.TrackInfo[] ti = m.getTrackInfo();
            for (int i = 0; i < ti.length; i++) {
                int t = ti[i].getTrackType(); if (t != 2 && t != 3 && t != 4) continue;
                if (tr.length() > 1) tr.append(',');
                tr.append("[").append(i).append(",").append(t).append(",").append(Net.q(ti[i].getLanguage())).append("]");
            }
        } catch (Exception e) { }
        return "{\"ready\":" + ready + ",\"pos\":" + pos / 1000.0 + ",\"dur\":" + Math.max(0, dur) / 1000.0 + ",\"playing\":" + pl + ",\"buffering\":" + buffering
            + ",\"ended\":" + ended + ",\"buf\":" + buf + ",\"w\":" + vw + ",\"h\":" + vh + ",\"err\":" + Net.q(err) + ",\"tracks\":" + tr.append("]") + "}";
    }
}
