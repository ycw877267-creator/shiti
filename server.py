"""Personal quiz server. Run python server.py --open."""
import base64, hashlib, hmac, json, os, secrets, sqlite3, sys, threading, time, traceback
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT/".deps"))
from materials import extract, recognize

DB = Path(os.getenv("QUIZ_DB", ROOT/"data"/"quiz.db"))
MAX = 48*1024*1024

def connect():
    return sqlite3.connect(DB, timeout=15, isolation_level=None)

def init():
    DB.parent.mkdir(exist_ok=True, parents=True)
    with closing(connect()) as db:
        db.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT UNIQUE, salt BLOB, pwd BLOB,
          state TEXT, rev INTEGER DEFAULT 0, change TEXT);
        CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid INTEGER, expires INTEGER);
        PRAGMA user_version=1;
        """)

def now():
    return int(time.time()*1000)

def password(p,salt):
    return hashlib.pbkdf2_hmac("sha256",p.encode(),salt,500000)

def tokenhash(s):
    return hashlib.sha256(s.encode()).hexdigest()

def encode(x):
    return json.dumps(x,ensure_ascii=False,separators=(',',':')).encode()

def settle(state, tick):
    """Freeze expired exams at the last server-accepted draft, including unattended exams."""
    changed = False
    for r in state.get('rounds',[]):
        if r.get('mode')!='模拟考试' or r.get('end') or r['deadline']>tick:
            continue
        changed = True
        r['end'] = r['deadline']
        r['pendingGrade'] = True
        for item in r['items']:
            item['done'] = True
            item['ok'] = bool(item['value']) and sorted(item['value'])==sorted(item['q']['answer'])
    return changed

class Handler(BaseHTTPRequestHandler):
    def reply(self, data, status=200, mime='application/json', cookie=None):
        body = data if isinstance(data,bytes) else encode(data)
        self.send_response(status)
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(body)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Content-Security-Policy","default-src 'self'; connect-src 'self' https:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'")
        if cookie is not None:
            secure = "; Secure" if os.getenv("QUIZ_HTTPS")=="1" else ""
            self.send_header("Set-Cookie",f"quiz={cookie}; Path=/; Max-Age={2592000 if cookie else 0}; HttpOnly; SameSite=Strict"+secure)
        self.end_headers()
        self.wfile.write(body)

    def fail(self,msg,code=400):
        self.reply(dict(error=msg),code)

    def do_GET(self):
        path=urlparse(self.path).path
        if path=="/cloud-link":
            cfg=ROOT/"cloud.local.txt"
            url=cfg.read_text(encoding='utf-8').strip() if cfg.is_file() else ""
            return self.reply({"url":url,"qr":bool(url and (ROOT/"web"/"cloud.svg").is_file())})
        filename="index.html" if path=="/" else path[1:]
        mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css",".svg":"image/svg+xml",".xlsx":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",".zip":"application/zip"}
        if "/" in filename or "\\" in filename or ":" in filename or Path(filename).suffix not in mime:
            return self.fail("未找到",404)
        f=ROOT/"web"/filename
        if not f.is_file():
            return self.fail("未找到",404)
        self.reply(f.read_bytes(),mime=mime[f.suffix])

    def do_POST(self):
        try:
            if self.headers.get("X-Quiz")!="1" or (self.headers.get("Origin") and urlparse(self.headers["Origin"]).netloc!=self.headers["Host"]):
                return self.fail("请求来源不符",403)
            length=int(self.headers["Content-Length"])
            if not 0<length<=MAX:
                return self.fail("单次数据不能超过 48 MB，请减少附件",413)
            body=json.loads(self.rfile.read(length))
            with closing(connect()) as db:
                self.api(db,body)
        except (ValueError,KeyError,TypeError,AttributeError) as e:
            self.fail(str(e)[:160])
        except (ConnectionAbortedError,ConnectionResetError,BrokenPipeError):
            pass
        except Exception:
            traceback.print_exc()
            self.fail("处理失败，请核对材料格式或检查服务日志",500)

    def api(self,db,b):
        token=next((v.strip()[5:] for v in self.headers.get("Cookie","").split(";") if v.strip().startswith("quiz=")),"")
        key=tokenhash(token)
        uid=db.execute("SELECT uid FROM sessions WHERE token=? AND expires>?",(key,now())).fetchone()
        uid=uid and uid[0]
        path=self.path
        cookie=None
        if path=="/logout":
            db.execute("DELETE FROM sessions WHERE token=?",(key,))
            return self.reply({},cookie="")
        if path in ("/login","/register") or (path=="/load" and not uid):
            name=b.get("name","").strip().lower()
            pwd=b.get("pwd","")
            guest=path=="/load"
            if not guest and (not 2<=len(name)<=32 or not 8<=len(pwd)<=128):
                return self.fail("账号 2–32 个字，密码 8–128 位")
            if path=="/login":
                row=db.execute("SELECT id,salt,pwd FROM users WHERE name=?",(name,)).fetchone()
                if not row or not hmac.compare_digest(password(pwd,row[1]),row[2]):
                    return self.fail("账号或密码不正确")
                uid=row[0]
            else:
                salt=secrets.token_bytes(16)
                args=(None if guest else name,salt,None if guest else password(pwd,salt))
                try:
                    if uid and db.execute("SELECT name IS NULL FROM users WHERE id=?",(uid,)).fetchone()[0]:
                        db.execute("UPDATE users SET name=?,salt=?,pwd=? WHERE id=?",(*args,uid))
                    else:
                        uid=db.execute("INSERT INTO users(name,salt,pwd) VALUES (?,?,?)",args).lastrowid
                except sqlite3.IntegrityError:
                    return self.fail("该账号已存在，请直接登录")
            cookie=secrets.token_hex(32)
            db.execute("DELETE FROM sessions WHERE token=? OR expires<=?",(key,now()))
            db.execute("INSERT INTO sessions VALUES (?,?,?)",(tokenhash(cookie),uid,now()+2592000000))
        if not uid:
            return self.fail("登录已过期，请重新登录",401)
        if path in ("/ocr","/extract"):
            raw=base64.b64decode(b["data"],validate=True)
            if path=="/ocr":
                try:
                    return self.reply(dict(text=recognize(raw)))
                except Exception:
                    traceback.print_exc()
                    return self.fail("识别失败，请检查中文 OCR 语言包，或手动填写文字")
            return self.reply(dict(pages=extract(b["name"],raw)))
        if path not in ("/load","/save","/login","/register","/check"):
            return self.fail("未知操作",404)
        db.execute("BEGIN IMMEDIATE")
        name,raw,rev,last=db.execute("SELECT name,state,rev,change FROM users WHERE id=?",(uid,)).fetchone()
        if path=="/check":
            db.commit()
            return self.reply(dict(uid=uid,rev=rev,time=now()))
        state=json.loads(raw) if raw else None
        tick=now()
        if state and settle(state,tick):
            rev+=1
            last="timeout"
            db.execute("UPDATE users SET state=?,rev=?,change=? WHERE id=?",(encode(state).decode(),rev,last,uid))
        status=200
        if path=="/save":
            if uid!=b["uid"]:
                return self.fail("当前账号已切换，请刷新",401)
            if last!=b["change"]:
                if rev!=b["rev"]:
                    status=409
                else:
                    new=b["state"]
                    if new["version"]!=1 or not isinstance(new["questions"],list) or not isinstance(new["rounds"],list):
                        return self.fail("不支持的数据版本")
                    prev={r["id"]:r for r in (state or {}).get("rounds",[])}
                    for r in new["rounds"]:
                        if r["mode"]=="模拟考试" and not r.get("end"):
                            old=prev.get(r["id"])
                            if old and not old.get("end"):
                                r["deadline"]=old["deadline"]
                            elif not old and not b.get("restore"):
                                r["start"]=tick
                                r["deadline"]=tick+int(r["minutes"])*60000
                    settle(new,tick)
                    state,rev,last=new,rev+1,b["change"]
                    db.execute("UPDATE users SET state=?,rev=?,change=? WHERE id=?",(encode(state).decode(),rev,last,uid))
        db.commit()
        self.reply(dict(uid=uid,name=name,state=state,rev=rev,time=tick,change=last),status,cookie=cookie)

if __name__=="__main__":
    init()
    port=int(os.getenv("QUIZ_PORT","7836"))
    host=os.getenv("QUIZ_HOST","127.0.0.1")
    server=ThreadingHTTPServer((host,port),Handler)
    url=f"http://127.0.0.1:{port}"
    print("Quiz server:",host,port,flush=True)
    if "--open" in sys.argv:
        import webbrowser
        threading.Timer(.5,lambda:webbrowser.open(url)).start()
    server.serve_forever()
