"""Windows desktop entry point for the local quiz app."""
import ctypes
import os
import subprocess
import sys
import time
from http.client import HTTPConnection, HTTPException
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PORT = 7836


def ready():
    connection = HTTPConnection("127.0.0.1", PORT, timeout=1)
    try:
        connection.request("GET", "/")
        page = connection.getresponse().read(8192).decode("utf-8", "replace")
        if "拾题 · 个人学习空间" not in page:
            raise RuntimeError(f"本机端口 {PORT} 已被其他程序占用，请关闭占用该端口的程序后重试。")
        return True
    except (OSError, HTTPException):
        return False
    finally:
        connection.close()


def launch():
    if not ready():
        log = ROOT / "data" / "startup.log"
        log.parent.mkdir(exist_ok=True)
        with log.open("wb") as output:
            child = subprocess.Popen(
                [str(Path(sys.executable).with_name("python.exe")), str(ROOT / "server.py")],
                cwd=ROOT, env=dict(os.environ, QUIZ_HOST="127.0.0.1", QUIZ_PORT=str(PORT)),
                creationflags=subprocess.CREATE_NO_WINDOW, stdin=subprocess.DEVNULL,
                stdout=output, stderr=subprocess.STDOUT,
            )
        deadline = time.monotonic() + 18
        while not ready():
            if child.poll() is not None or time.monotonic() > deadline:
                raise RuntimeError(f"拾题服务未能启动。请双击项目中的 start.cmd 检查依赖。\n日志位置：{log}")
            time.sleep(0.2)
    os.startfile(f"http://127.0.0.1:{PORT}/")


if __name__ == "__main__":
    try:
        launch()
    except Exception as error:
        ctypes.windll.user32.MessageBoxW(None, str(error), "拾题 · 启动提示", 0x10)
