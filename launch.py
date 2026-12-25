import os, sys, webbrowser
from http.client import HTTPConnection

port=int(os.getenv('QUIZ_PORT','7836'))
conn=HTTPConnection('127.0.0.1',port,timeout=2)
try:
    conn.request("GET","/")
    if '拾题' in conn.getresponse().read(4096).decode('utf-8',errors='ignore'):
        webbrowser.open(f'http://127.0.0.1:{port}/')
        raise SystemExit(0)
except OSError:
    pass
finally:
    conn.close()
os.execv(sys.executable,[sys.executable,"server.py","--open"])
