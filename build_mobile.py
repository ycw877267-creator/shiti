"""Assemble the mobile site from application assets only."""
from pathlib import Path
import sys
base=Path(__file__).resolve().parent
sys.path.insert(0,str(base/'.deps'))
from PIL import Image
src=base/'web'
target=base/'cloud'/'src'
target.mkdir(exist_ok=True,parents=True)
for name in 'app.js assist.js core.js design.js import.js library.js practice.js question-editor.js seed.js sources.js ui.js extension.zip style.css workspace.css'.split():
    (target/name).write_bytes((src/name).read_bytes())
for name in 'phone.css sync.js install.js text-file.js sw.js app.webmanifest'.split():
    (target/name).write_bytes((base/'mobile'/name).read_bytes())
icon=Image.open(base/'shiti-indigo.ico').convert('RGBA')
for size in (180,192,512):
    out=Image.new('RGB',(size,size),'#465695')
    layer=icon.resize(out.size,Image.Resampling.LANCZOS)
    out.paste(layer,mask=layer.getchannel('A'))
    out.save(target/f'icon{size}.png')
index=(src/'index.html').read_text(encoding='utf-8').replace('个人学习空间','随身题库').replace('<link rel="icon" href="logo.svg">','''<link rel="icon" href="/icon192.png">
  <link rel="stylesheet" href="/phone.css">
  <link rel="manifest" href="/app.webmanifest">
  <meta name="theme-color" content="#465695">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="拾题">
  <meta name="mobile-web-app-capable" content="yes">
  <link rel="apple-touch-icon" href="/icon180.png">''')
(target/'index.html').write_text(index,encoding='utf-8')
