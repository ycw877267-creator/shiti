import server, unittest, tempfile, threading, json, http.client, io
from pathlib import Path
from materials import extract
from PIL import Image
import docx

class ServiceTests(unittest.TestCase):
    def setUp(self):
        self.folder=tempfile.TemporaryDirectory()
        server.DB=Path(self.folder.name)/"test.db"
        server.init()
        self.http=server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler)
        threading.Thread(target=self.http.serve_forever,daemon=True).start()
        self.cookie=""
    def tearDown(self):
        self.http.shutdown()
        self.http.server_close()
        self.folder.cleanup()
    def request(self,path,expected=200,**args):
        c=http.client.HTTPConnection("127.0.0.1",self.http.server_port,timeout=10)
        c.request('POST','/'+path,json.dumps(args),{'Cookie':self.cookie,'X-Quiz':'1'})
        r=c.getresponse()
        if r.getheader('set-cookie'):
            self.cookie=r.getheader('set-cookie').split(';')[0]
        body=json.loads(r.read())
        c.close()
        self.assertEqual(r.status,expected,body)
        return body
    def test_retries_and_version(self):
        d=self.request('load')
        job=dict(uid=d['uid'],rev=0,change='first',state=dict(version=1,questions=[],rounds=[]))
        self.assertEqual(self.request('save',**job)['rev'],1)
        self.assertEqual(self.request('save',**job)['rev'],1)
        job['change']='different'
        self.assertEqual(self.request('save',409,**job)['rev'],1)
        self.request('register',name='student',pwd='practice567')
        self.cookie=""
        self.assertIsNone(self.request('load')['state'])
        self.assertEqual(self.request('login',name='student',pwd='practice567')['rev'],1)
    def test_expiry(self):
        d=self.request('load')
        t=server.now
        try:
            server.now=lambda:1000000
            r=dict(id='r',mode='模拟考试',minutes=1,start=0,deadline=0,items=[dict(q=dict(answer=['a']),value=['a'])])
            state=dict(version=1,questions=[],rounds=[r])
            ret=self.request('save',uid=d['uid'],rev=0,change='job',state=state)
            self.assertEqual(ret['state']['rounds'][0]['deadline'],1060000)
            server.now=lambda:1070000
            ret=self.request('load')
            self.assertEqual(ret['state']['rounds'][0]['end'],1060000)
            self.assertTrue(ret['state']['rounds'][0]['items'][0]['ok'])
            self.assertEqual(ret['rev'],self.request('load')['rev'])
        finally:
            server.now=t
    @unittest.skipUnless(Path("C:/Windows/OCR/zh-cn").exists(),"requires Windows Chinese OCR")
    def test_tall_image(self):
        from PIL import ImageDraw, ImageFont
        from materials import recognize
        im=Image.new('RGB',(1280,5050),'white')
        draw=ImageDraw.Draw(im)
        font=ImageFont.truetype("C:/Windows/Fonts/msyh.ttc",42)
        for y,label in [(150,"第一道题"),(2378,"北京上海"),(4777,"南京杭州")]:
            draw.text((90,y),label,font=font,fill="black")
        buf=io.BytesIO()
        im.save(buf,"PNG")
        text=recognize(buf.getvalue())
        for label in ["第一道题","北京上海","南京杭州"]:
            self.assertEqual(text.count(label),1,repr(text))
    def test_files(self):
        self.assertEqual(len(extract('x.xlsx',Path('web/template.xlsx').read_bytes())[0]['table']),4)
        self.assertEqual(extract('x.txt','正确答案'.encode('gb18030'))[0]['text'],'正确答案')
        self.assertEqual(extract('x.tsv','题干\t答案\n一\t二'.encode('utf-16'))[0]['table'][1],['一','二'])
        self.assertEqual(extract('x.csv','题干,答案\n"foo,bar",A'.encode('utf-8-sig'))[0]['table'][1],['foo,bar','A'])
        stream=io.BytesIO()
        document=docx.Document()
        document.add_paragraph('判断题')
        document.save(stream)
        self.assertEqual(extract('x.docx',stream.getvalue())[0]['text'],'判断题')
        table=document.add_table(rows=2,cols=2)
        table.cell(0,0).text='题目'
        table.cell(0,1).text='标准答案'
        table.cell(1,0).text='水的化学式'
        table.cell(1,1).text='H₂O'
        stream=io.BytesIO()
        document.save(stream)
        self.assertEqual(extract('x.docx',stream.getvalue())[1]['table'][1][1],'H₂O')
        stream=io.BytesIO()
        Image.new('RGB',(400,400),'white').save(stream,'PDF')
        self.assertIn('img',extract('x.pdf',stream.getvalue())[0])
if __name__=='__main__':
    unittest.main()
