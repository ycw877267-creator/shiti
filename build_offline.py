"""Bundle the shared UI, with no network client, in a single local HTML file."""
from pathlib import Path
from base64 import b64encode
import re, hashlib, sys, json
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'.deps'))
from PIL import Image
web=ROOT/'web'
native=ROOT/'offline'
ios=ROOT/'ios'/'Generated'
android=ROOT/'android'/'build'
imports=re.compile(r"^import \{([^}]+)\} from '\./([\w-]+\.js)'$",re.M)
exports=re.compile(r'^export (?:async )?(?:const|function) ([\w$]+)',re.M)

def bundle():
    loaded=set()
    chunks=["'use strict';(async()=>{const modules=Object.create(null);"]
    def visit(file):
        if file in loaded:return
        loaded.add(file)
        src={'sync.js':native/'sync.js','text-file.js':ROOT/'mobile'/'text-file.js'}.get(file,web/file)
        code=src.read_text(encoding='utf-8') if file!='assist.js' else "export const panel=()=>''\nexport const assist=()=>{}"
        def link(m):
            visit(m[2])
            return 'const {'+m[1].replace(' as ',':')+"}=modules['"+m[2]+"'];"
        code=imports.sub(link,code)
        names=exports.findall(code)
        code=re.sub(r'^export ','',code,flags=re.M)
        chunks.append("modules['"+file+"']=await (async()=>{\n"+code+"\nreturn {"+','.join(names)+"}})();")
    visit('app.js')
    chunks.append("})()")
    return '\n'.join(chunks)
def build():
    js=bundle()
    assert '</script' not in js.lower()
    integrity=b64encode(hashlib.sha256(js.encode()).digest()).decode()
    css='\n'.join(f.read_text(encoding='utf-8') for f in (web/'style.css',web/'workspace.css',ROOT/'mobile'/'phone.css',native/'offline.css'))
    text=f"""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-{integrity}'; style-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'">
<title>拾题</title><style>{css}</style></head>
<body><div id="shell"><div class="empty">正在打开本机题库…</div></div>
<dialog id="popup" aria-label="拾题"></dialog><div role="status" id="toast"></div>
<script>{js}</script></body></html>"""
    for d in (ios,android/'assets'):
        d.mkdir(parents=True,exist_ok=True)
        (d/'index.html').write_bytes(text.encode())
    icon=Image.open(ROOT/'shiti-indigo.ico').convert('RGBA')
    def save_icon(path,size):
        path.parent.mkdir(parents=True,exist_ok=True)
        base=Image.new('RGB',(size,size),'#465695')
        image=icon.resize(base.size,Image.Resampling.LANCZOS)
        base.paste(image,mask=image.getchannel('A'))
        base.save(path)
    for dpi,size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
        save_icon(android/'res'/('mipmap-'+dpi)/'ic_launcher.png',size)
    catalog=ios/'Assets.xcassets'
    app=catalog/'AppIcon.appiconset'
    save_icon(app/'Icon.png',1024)
    info={'info':{'author':'xcode','version':1}}
    (catalog/'Contents.json').write_text(json.dumps(info))
    (app/'Contents.json').write_text(json.dumps(dict(info,images=[dict(filename='Icon.png',idiom='universal',platform='ios',size='1024x1024')])))
    print('Offline resources:',len(text.encode()),'bytes')
if __name__=='__main__':build()
