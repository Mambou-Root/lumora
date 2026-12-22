from playwright.sync_api import sync_playwright
svg=open('/home/claude/lumora/www/logo.svg').read(); R='/home/claude/lumora/res/'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); g=b.new_page(viewport={'width':192,'height':192})
    g.set_content('<style>*{margin:0}svg{width:192px;height:192px;display:block}</style>'+svg); g.screenshot(path=R+'mipmap-xxxhdpi/ic_launcher.png',omit_background=True)
    g=b.new_page(viewport={'width':320,'height':180},device_scale_factor=2); g.set_content('<style>*{margin:0;box-sizing:border-box}body{width:320px;height:180px;background:radial-gradient(circle at 100% 0,#1d1738 45%,transparent 46%),radial-gradient(circle at 0 110%,#28131b 48%,transparent 49%),#0b0d14;display:flex;align-items:center;justify-content:center;font-family:Roboto,Helvetica,Arial;color:#f3f5f9}svg{width:84px;margin-right:14px}b{font-size:38px;letter-spacing:-1px;display:block;line-height:1}small{color:#ff5a76;font-weight:700;font-size:10.5px}</style>'+svg+'<div><b>LUMORA</b><small>TON ÉCRAN, TES SOURCES.</small></div>'); g.screenshot(path=R+'drawable-nodpi/banner.png')
    b.close()
