"""Build a signed offline APK with JDK 17 and Android SDK Platform/Build Tools 35."""
from pathlib import Path
import os, subprocess, shutil, sys, secrets, zipfile, hashlib
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
import build_offline
os.chdir(root)
build_offline.build()
windows=os.name=='nt'
toolcache=root/'.test'/'android-tools'
sdk=Path(os.environ.get('ANDROID_HOME') or os.environ.get('ANDROID_SDK_ROOT') or toolcache)
bt=sdk/'build-tools'/'35.0.0'
platform=sdk/'platforms'/'android-35'/'android.jar'
if sdk==toolcache:
    bt=sdk/'buildtools'/'android-15'
    platform=sdk/'platform'/'android-35'/'android.jar'
home=os.environ.get('JAVA_HOME')
jdk=Path(home)/'bin' if home else next((toolcache/'jdk').glob('*/bin'),Path(''))
def exe(name,folder):
    f=folder/(name+('.exe' if windows else ''))
    return str(f) if f.is_file() else (shutil.which(name) or name)
def run(*args):
    subprocess.run(list(map(str,args)),check=True)
java=exe('java',jdk)
aapt=exe('aapt2',bt)
out=root/'android'/'build'
classes=out/'classes'
classes.mkdir(exist_ok=True)
release=root/'release'
release.mkdir(exist_ok=True)
apk=release/'Shiti-1.0.2.apk'
run(aapt,'compile','--dir',out/'res','-o',out/'res.zip')
run(aapt,'link','-I',platform,'--manifest','android/AndroidManifest.xml','-A',out/'assets','-o',out/'app.zip',out/'res.zip')
run(exe('javac',jdk),'-encoding','UTF-8','-source','8','-target','8','-bootclasspath',str(platform)+os.pathsep+str(bt/'core-lambda-stubs.jar'),'-d',classes,'android/MainActivity.java')
run(java,'-cp',bt/'lib'/'d8.jar','com.android.tools.r8.D8','--release','--lib',platform,'--min-api','26','--output',out,*sorted(classes.rglob('*.class')))
with zipfile.ZipFile(out/'app.zip','a') as z:z.write(out/'classes.dex','classes.dex')
run(exe('zipalign',bt),'-f','4',out/'app.zip',out/'aligned.apk')
keys=root/'signing'
keys.mkdir(exist_ok=True,mode=0o700)
ks=keys/'shiti.p12'
pw=keys/'signing.pass'
if not ks.exists():
    if not pw.exists():
        with pw.open('x',encoding='ascii') as stream:stream.write(secrets.token_urlsafe(36)+'\n')
        pw.chmod(0o600)
    run(exe('keytool',jdk),'-genkeypair','-storetype','PKCS12','-keystore',ks,'-storepass:file',pw,'-alias','shiti','-keyalg','RSA','-keysize','3072','-validity','10000','-dname','CN=Shiti Offline')
sign=[java,'-jar',bt/'lib'/'apksigner.jar']
run(*sign,'sign','--ks',ks,'--ks-pass','file:'+str(pw),'--ks-key-alias','shiti','--v4-signing-enabled','false','--out',apk,out/'aligned.apk')
run(*sign,'verify','--verbose','--print-certs',apk)
run(exe('zipalign',bt),'-c','4',apk)
perms=subprocess.check_output([aapt,'dump','permissions',str(apk)])
assert b'android.permission.' not in perms
with zipfile.ZipFile(apk) as z:
    assert z.testzip() is None
    assert z.read('assets/index.html')==(out/'assets'/'index.html').read_bytes()
    assert z.read('classes.dex').startswith(b'dex')
digest=hashlib.sha256(apk.read_bytes()).hexdigest()
(release/(apk.name+'.sha256')).write_text(digest+'  '+apk.name+'\n',encoding='ascii')
print(apk.name,apk.stat().st_size,digest)
