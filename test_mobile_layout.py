"""Measure space for question content in the offline bundle, without scrolling to locate buttons."""
from pathlib import Path
import sys, json, base64, io
sys.path.insert(0,str(Path('.deps').resolve()))
from PIL import Image
from playwright.sync_api import sync_playwright,expect

out=Path('.test')
out.mkdir(exist_ok=True)
baseline='--baseline' in sys.argv
fixture=Path('ios/Generated/index.html').resolve().as_uri()
sizes=[(320,568),(360,640),(375,667),(390,844),(412,780)]
medium='某同学准备将课程资料保存到电脑，关机后第二天还要继续使用。以下哪种存储设备更适合长期保存这些资料？'
choices=['使用处理器内部的高速缓存','将资料暂存在计算机的内存中','将文件保存到电脑的固态硬盘中','仅将资料复制到系统的剪贴板上']
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True)
    ctx=b.new_context(has_touch=True,is_mobile=True,offline=True)
    ctx.add_init_script("""window.Shiti={record(op,key,data){
        if(op==='write') localStorage.setItem(key,data)
        return localStorage.getItem(key)||''
    }}""")
    p=ctx.new_page()
    p.set_default_timeout(3500)
    errors=[]
    p.on('pageerror',lambda e:errors.append(e))
    p.on('dialog',lambda d:d.accept())
    p.goto(fixture)
    p.wait_for_selector('.hero')
    def tap(action):
        p.locator('[data-a="'+action+'"]:visible').first.click()
    def start(stem,opts,pic='',multi=False):
        p.evaluate("""([stem,opts,pic,multi])=>{
          const s=JSON.parse(localStorage.library)
          const q=s.questions[0]
          q.type=multi?'多选':'单选'
          q.stem=stem;q.pic=pic;q.bank='计算机基础与应用 · 期末练习题库（第一至第三章）'
          q.opts=opts.map((text,i)=>({text,id:String(i+1).padStart(24,'0')}))
          q.answer=q.opts.slice(0,multi?2:1).map(o=>o.id)
          s.questions[1]={...q,id:s.questions[1].id,stem:'这是下一道题。',pic:''}
          s.rounds=[]
          localStorage.library=JSON.stringify(s)
        }""",[stem,opts,pic,multi])
        p.reload()
        tap('quick')
        p.wait_for_selector('.option')
        if pic:p.locator('.paper img').evaluate('img=>img.decode()')
    def measure():
        return p.evaluate("""()=>{
          const el=s=>document.querySelector(s)
          const r=s=>el(s).getBoundingClientRect()
          const last=[...document.querySelectorAll('.option')].at(-1)
          return [Math.round(r('.stem').top),Math.round(last.getBoundingClientRect().bottom),
            Math.round(r('.answerbar').top),scrollY,document.documentElement.scrollWidth-innerWidth]
        }""")
    def screenshot(name):
        p.screenshot(path=out/('layout-'+name+('-before' if baseline else '')+'.png'))
    def fits():
        top,end,bar,y,overflow=measure()
        assert 0<=top<end<=bar and y==0 and overflow==0,measure()
        assert p.locator('.option').evaluate_all('ns=>ns.every(o=>o.clientHeight>=42&&o.scrollHeight<=o.clientHeight+1&&o.scrollWidth<=o.clientWidth+1)')
    for w,h in sizes:
        p.set_viewport_size(dict(width=w,height=h))
        start(medium,choices)
        print(w,h,measure())
        if w in (320,360,390):screenshot(str(w))
        if baseline:continue
        fits()
        p.locator('.option').last.tap()
        fits()
        tap('submit')
        expect(p.locator('.feedback')).to_be_visible()
        tap('pos')
        assert p.evaluate('scrollY')==0
    if baseline:sys.exit()
    p.set_viewport_size(dict(width=320,height=568))
    start(medium*2,['第一项','第二项','第三项','第四项','第五项','第六项'],multi=True)
    fits()
    assert p.locator('.paired').count()==1
    p.locator('.option').last.tap()
    fits()
    screenshot('short-options')
    p.set_viewport_size(dict(width=360,height=640))
    start(medium,choices+['将文档临时留在程序窗口中'],multi=True)
    fits()
    p.locator('.option').nth(1).tap()
    p.locator('.option').last.tap()
    fits()
    expect(p.locator('.option.selected')).to_have_count(2)
    screenshot('multi')
    tap('sheet')
    expect(p.locator('.sheetdialog .numbers button')).to_have_count(2)
    tap('close')
    buf=io.BytesIO()
    Image.new('RGB',(640,800),'#c1c6ed').save(buf,'PNG')
    start('请根据题图选择正确的答案。',choices,'data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode())
    fits()
    screenshot('picture')
    tap('zoomQuestion')
    p.locator('.zoomImage').tap()
    expect(p.locator('.zoomImage')).to_have_class('zoomImage actualSize')
    tap('close')
    fits()
    start(medium*6,choices+['A'*160])
    assert measure()[-1]==0
    last=p.locator('.option').last
    p.evaluate('window.scrollTo(0,document.body.scrollHeight)')
    assert measure()[1]<=measure()[2]
    last.tap()
    expect(last).to_have_attribute('aria-pressed','true')
    tap('pos')
    assert p.evaluate('scrollY')==0
    tap('go')
    tap('exam')
    tap('begin')
    expect(p.locator('#watch')).to_be_visible()
    assert measure()[-1]==0
    screenshot('exam')
    assert not errors,errors
    print('Multi-select, image zoom, long text scroll, next and exam passed')
    b.close()
