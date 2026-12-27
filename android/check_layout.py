"""Smoke test on the disposable CI emulator, with the built-in demo library only."""
import re
import subprocess
import time
import xml.etree.ElementTree as ET


def adb(*args):
    return subprocess.check_output(["adb", *args], timeout=20)


def bounds(*labels):
    for attempt in range(4):
        time.sleep(1)
        adb("shell", "uiautomator", "dump", "/sdcard/window.xml")
        root = ET.fromstring(adb("exec-out", "cat", "/sdcard/window.xml"))
        matches = {}
        for node in root.iter("node"):
            text = node.get("text", "") + node.get("content-desc", "")
            for label in labels:
                if label in text:
                    matches[label] = list(map(int, re.findall(r"\d+", node.get("bounds"))))
        if all(label in matches for label in labels):
            return [matches[label] for label in labels]
    print([n.get("text") for n in root.iter("node") if n.get("text")])
    raise AssertionError(f"Expected visible controls: {labels}")


def tap(rect):
    left, top, right, bottom = rect
    adb("shell", "input", "tap", str((left+right)//2), str((top+bottom)//2))


tap(bounds("开始练习")[0])
stem, last, submit = bounds("算术运算", "输入设备", "提交答案")
assert 0 <= stem[1] < last[1] < last[3] <= submit[1], (stem, last, submit)
tap(last)
tap(submit)
bounds("回答错误")
print("Last option visible and selectable without scrolling:", stem, last, submit)

adb("shell", "input", "keyevent", "KEYCODE_BACK")
tap(bounds("背题库")[0])
tap(bounds("开始背题")[0])
tap(bounds("看答案")[0])
tap(bounds("没记住")[0])
bounds("已背 1", "看答案")
print("Flashcard revealed, rated and advanced")
