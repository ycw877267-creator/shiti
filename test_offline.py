"""Exercise the exact native bundle offline with mock Android and WKWebView bridges."""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys, json, zipfile
sys.path.insert(0,str(Path('.deps').resolve()))
from playwright.sync_api import sync_playwright, expect
out=Path('.test')
out.mkdir(exist_ok=True)
source=Path('ios/Generated/index.html').read_bytes()
assert source==Path('android/build/assets/index.html').read_bytes()
assert b'chatgpt.site' not in source
assert b"default-src 'none'" in source
with TemporaryDirectory() as tmp, sync_playwright() as pw:
    page=Path(tmp)/'index.html'
    page.write_bytes(source)
    b=pw.chromium.launch(channel='chrome',headless=True)
    for mode in ['android','ios']:
        c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,offline=True)
        c.add_init_script("""const record=(op,key,data)=>{
          if(op==='read')return localStorage.getItem(key)||''
          if(op==='write')localStorage.setItem(key,data)
          if(op==='export')localStorage.setItem('exported',data)
          return 'ok'
        };"""+("window.Shiti={record}" if mode=='android' else "window.webkit={messageHandlers:{shiti:{postMessage:async ({op,key,data})=>record(op,key,data)}}}"))
        errors=[]
        p=c.new_page()
        p.on('pageerror',lambda e:(print(e.stack),errors.append(str(e))))
        p.on('console',lambda m:print(m.text[:160]) if m.type=='error' else None)
        p.on('dialog',lambda d:d.accept())
        p.on('request',lambda r:errors.append(r.url) if r.url.startswith('http') else None)
        p.set_default_timeout(3500)
        def tap(a):
            p.locator('[data-a="'+a+'"]:visible').first.click()
        p.goto(page.as_uri())
        expect(p.locator('.deviceLine')).to_contain_text('已存本机')
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        p.screenshot(path=out/(mode+'-offline.png'))
        tap('import')
        assert not p.locator('#apiKey').count()
        p.fill('#bank','本机练习')
        p.fill('#paste','1.【判断题】太阳从东方升起。\n正确答案：正确')
        tap('parse')
        p.locator('dialog footer button.primary').last.click()
        p.wait_for_selector('.success')
        tap('batchStart')
        p.locator('.option').first.click()
        tap('submit')
        expect(p.locator('.feedback')).to_contain_text('回答正确')
        p.reload()
        expect(p.locator('.hero')).to_contain_text('继续练习')
        tap('resume')
        expect(p.locator('.feedback')).to_contain_text('回答正确')
        tap('finish')
        expect(p.locator('.report')).to_contain_text('100%')
        p.locator('.report [data-v="首页"]').click()
        p.locator('.deviceLine').click()
        tap('export')
        backup=json.loads(p.evaluate("localStorage.getItem('exported')"))
        assert backup['rounds'][0]['items'][0]['ok']
        backup['questions'][0]['bank']='恢复测试'
        p.set_input_files('#backup',{'name':'backup.json','mimeType':'application/json','buffer':json.dumps(backup).encode()})
        tap('replace')
        p.reload()
        expect(p.locator('#content')).to_contain_text('恢复测试')
        assert not errors,errors
        print(mode,'offline import, grade, resume, report, export and restore passed')
        c.close()
    b.close()
