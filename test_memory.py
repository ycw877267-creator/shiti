"""Check answer previews and flashcards in an isolated offline WebView simulation."""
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
    p.on('dialog',lambda d:d.accept())
    p.add_init_script("""window.Shiti={record(op,key,data){
        if(op==='write')localStorage.setItem(key,data)
        return localStorage.getItem(key)||''
    }}""")
    p.goto(Path('ios/Generated/index.html').resolve().as_uri())
    p.wait_for_selector('.hero')
    p.evaluate("""()=>{
      const s=JSON.parse(localStorage.library)
      s.questions=s.questions.slice(0,6)
      s.questions.forEach((q,i)=>{
        q.bank='计算机基础'
        q.chapter='第一章'
        if(i<3){
          q.type=i===0?'填空':'简答'
          q.stem=['计算机中，1 字节等于 ____ 个二进制位。','简述内存和硬盘在用途及数据保存方面的区别。','这题还没有答案。'][i]
          q.opts=[]
          q.answer=[['8'],['内存用于暂存正在使用的数据，断电后通常丢失。\\n硬盘用于长期存储数据，断电后仍能保存。'],[]][i]
          q.note=i===0?'一个字节由 8 个比特组成。':''
        }
      })
      localStorage.library=JSON.stringify(s)
    }""")
    p.reload()
    def tap(action,v=None):
        sel='[data-a="'+action+'"]'+('' if v is None else '[data-v="'+str(v)+'"]')
        p.locator(sel+':visible').first.tap()
    def shot(name):
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        p.screenshot(path=out/('study-'+name+'.png'))
    def state():
        return p.evaluate('JSON.parse(localStorage.library)')
    def kind(t):
        p.locator('[data-kind="'+t+'"]').tap()
    def check_hidden():
        expect(p.locator('.paper .reference')).to_have_count(0)
        expect(p.locator('.paper .right')).to_have_count(0)
    shot('home')
    tap('quick')
    check_hidden()
    tap('reveal')
    expect(p.locator('.reference')).to_contain_text('8 个比特')
    expect(p.locator('#written')).to_have_value('')
    shot('fill')
    tap('reveal')
    check_hidden()
    tap('pos',1)
    p.fill('#written','内存断电后通常丢失')
    draft=state()
    tap('reveal')
    expect(p.locator('.reference')).to_contain_text('硬盘用于长期')
    shot('written')
    tap('reveal')
    expect(p.locator('#written')).to_have_value('内存断电后通常丢失')
    assert state()==draft
    tap('reveal')
    tap('submit')
    expect(p.locator('.feedback')).to_contain_text('请对照答案自评')
    expect(p.locator('[data-a=reveal]')).to_have_count(0)
    p.locator('[data-a=judge]').first.tap()
    tap('pos',2)
    tap('reveal')
    expect(p.locator('.reference')).to_contain_text('还没有参考答案')
    tap('pos',3)
    expect(p.locator('[data-a=reveal]')).to_have_count(0)
    tap('finish')
    tap('go','首页')
    before=state()
    assert before['stats'] and len(before['rounds'])==1
    daily=p.locator('.dailygoal').inner_text()
    tap('memorize')
    expect(p.locator('#memoryHint')).to_contain_text('跳过 1 道')
    expect(p.locator('#size')).to_have_value('5')
    expect(p.locator('#mix')).not_to_be_visible()
    kind('填空')
    kind('简答')
    expect(p.locator('#size')).to_have_value('2')
    shot('setup')
    tap('begin')
    check_hidden()
    expect(p.locator('#written, [data-a=submit], [data-a=recall]')).to_have_count(0)
    tap('reveal')
    shot('card')
    tap('recall','known')
    check_hidden()
    tap('go','首页')
    p.reload()
    expect(p.locator('.hero')).to_contain_text('继续背题')
    expect(p.locator('.ring')).to_contain_text('50%')
    tap('resume')
    expect(p.locator('.stem')).to_contain_text('简述内存')
    tap('sheet')
    expect(p.locator('.sheetdialog .filled')).to_have_count(1)
    tap('close')
    tap('reveal')
    shot('short')
    tap('flag')
    expect(p.locator('.reference')).to_contain_text('硬盘用于长期')
    tap('recall','again')
    expect(p.locator('.memoryReport')).to_contain_text('再背没记住的 1 题')
    shot('summary')
    tap('repeatMemory','remaining')
    assert len(state()['rounds'][0]['items'])==1
    expect(p.locator('.stem')).to_contain_text('简述内存')
    check_hidden()
    tap('reveal')
    tap('recall','known')
    tap('go','首页')
    assert state()['stats']==before['stats'] and state()['rounds'][-1]==before['rounds'][0]
    assert p.locator('.dailygoal').inner_text()==daily
    p.set_viewport_size({'width':320,'height':568})
    tap('go','我的题库')
    tap('bank','计算机基础')
    p.fill('#search','内存和硬盘')
    tap('memoryFiltered')
    expect(p.locator('#size')).to_have_value('1')
    tap('close')
    tap('go','首页')
    tap('random')
    p.locator('[data-mode=memory]').tap()
    kind('单选')
    tap('begin')
    check_hidden()
    tap('reveal')
    expect(p.locator('.paper .right')).to_have_count(1)
    shot('choice')
    tap('reveal')
    check_hidden()
    tap('finish')
    expect(p.locator('.memoryReport')).to_contain_text('再背剩余')
    tap('go','首页')
    tap('exam')
    expect(p.locator('.studyModes')).to_have_count(0)
    tap('begin')
    expect(p.locator('[data-a=reveal]')).to_have_count(0)
    assert not errors,errors
    print('Written answer preview, draft, self-grading, missing keys, study filters, resume, replay, stats and exam isolation passed')
    browser.close()
