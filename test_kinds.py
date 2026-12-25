"""Use a temporary offline library to check multi-type selection and the resulting rounds."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path('.deps').resolve()))
from playwright.sync_api import sync_playwright, expect

out=Path('.test')
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    p=browser.new_page(viewport={'width':360,'height':640},is_mobile=True,has_touch=True,offline=True)
    p.set_default_timeout(4000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script("""window.Shiti={record(op,key,data){
        if(op==='write')localStorage.setItem(key,data)
        return localStorage.getItem(key)||''
    }}""")
    p.goto(Path('ios/Generated/index.html').resolve().as_uri())
    p.wait_for_selector('.hero')
    p.evaluate("""()=>{
      const s=JSON.parse(localStorage.library)
      s.questions=s.questions.slice(0,7)
      s.questions.forEach((q,i)=>{
        q.bank='综合题库'
        q.chapter=i<4?'基础':'进阶'
        if(i>=3){
          q.type=['填空','单选','案例','简答'][i-3]
          if(i!==4){q.opts=[];q.answer=i===3?[]:['示例']}
        }
      })
      localStorage.library=JSON.stringify(s)
    }""")
    p.reload()
    def tap(a):
        p.locator('[data-a="'+a+'"]:visible').first.tap()
    def kind(t):
        p.locator('[data-kind="'+t+'"]').tap()
    def library():
        p.locator('[data-a=go][data-v="我的题库"]:visible').first.tap()
    def check_round():
        p.wait_for_function("JSON.parse(localStorage.library).rounds.length>0")
        assert sorted(p.evaluate("JSON.parse(localStorage.library).rounds[0].items.map(i=>i.q.type)"))==sorted(['单选','多选','填空','单选'])
    tap('random')
    for t in ['单选','多选','填空']:kind(t)
    expect(p.locator('#size')).to_have_value('4')
    p.screenshot(path=out/'types.png')
    p.fill('#size','3')
    p.select_option('#chSel','进阶')
    expect(p.locator('#size')).to_have_value('1')
    kind('单选')
    expect(p.locator('[data-a=begin]')).to_be_disabled()
    kind('')
    expect(p.locator('#size')).to_have_value('3')
    p.select_option('#chSel','')
    expect(p.locator('#size')).to_have_value('3')
    for t in ['单选','多选','填空']:kind(t)
    p.fill('#size','4')
    tap('begin')
    check_round()
    tap('go')
    library()
    p.locator('[data-a=bank][data-v="综合题库"]').tap()
    p.locator('#scope').tap()
    for t in ['多选','填空','单选']:kind(t)
    p.check('#onlyPending')
    expect(p.locator('#scopeCount')).to_have_text('共 1 题')
    p.uncheck('#onlyPending')
    p.locator('#applyScope').tap()
    expect(p.locator('.libraryQuestion')).to_have_count(4)
    p.locator('#scope').tap()
    p.locator('#resetScope').tap()
    expect(p.locator('#scopeCount')).to_have_text('共 7 题')
    tap('close')
    expect(p.locator('.libraryQuestion')).to_have_count(4)
    tap('filtered')
    expect(p.locator('#size')).to_have_value('4')
    p.set_viewport_size({'width':320,'height':568})
    assert p.locator('dialog').evaluate('d=>d.scrollWidth<=d.clientWidth')
    tap('begin')
    p.wait_for_function('JSON.parse(localStorage.library).rounds.length===2')
    check_round()
    assert not errors,errors
    print('Random and ordered rounds, chapter changes, manual limit, empty filters, pending, reset and cancel passed')
    browser.close()
