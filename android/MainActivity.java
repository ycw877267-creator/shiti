package io.github.ycw877267.shiti;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.util.AtomicFile;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    private static final int PICK=11, EXPORT=12;
    private WebView view;
    private ValueCallback<Uri[]> picker;
    private String pendingExport;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        view=new WebView(this);
        view.setBackgroundColor(Color.rgb(245,246,251));
        FrameLayout screen=new FrameLayout(this);
        screen.addView(view,FrameLayout.LayoutParams.MATCH_PARENT,FrameLayout.LayoutParams.MATCH_PARENT);
        if (Build.VERSION.SDK_INT>=35) {
            // Lay out the WebView inside the safe bounds so its fixed footer clears system bars.
            screen.setOnApplyWindowInsetsListener((v,w)->{
                android.graphics.Insets i=w.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(i.left,i.top,i.right,i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(screen);
        WebSettings s=view.getSettings();
        s.setBlockNetworkLoads(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setDomStorageEnabled(true);
        s.setJavaScriptEnabled(true);
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){return true;}
            @Override public boolean shouldOverrideUrlLoading(WebView w,String url){return true;}
        });
        view.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(picker!=null)picker.onReceiveValue(null);
                picker=callback;
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                String[] types=params.getAcceptTypes();
                intent.setType(types.length==1&&types[0].startsWith("image/")?"image/*":"*/*");
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                try{startActivityForResult(intent,PICK);}
                catch(ActivityNotFoundException e){picker=null;callback.onReceiveValue(null);notice("没有可用的文件选择器");}
                return true;
            }
            @Override public boolean onJsConfirm(WebView w,String url,String message,JsResult result){
                new AlertDialog.Builder(MainActivity.this).setTitle("拾题").setMessage(message)
                    .setPositiveButton("确定",(d,i)->result.confirm()).setNegativeButton("取消",(d,i)->result.cancel())
                    .setOnCancelListener(d->result.cancel()).show();
                return true;
            }
        });
        view.addJavascriptInterface(new Storage(),"Shiti");
        try(InputStream in=getAssets().open("index.html"); ByteArrayOutputStream buf=new ByteArrayOutputStream()){
            byte[] b=new byte[16384];
            for(int n;(n=in.read(b))!=-1;)buf.write(b,0,n);
            view.loadDataWithBaseURL("https://offline.invalid/",buf.toString("UTF-8"),"text/html","UTF-8",null);
        }catch(IOException e){notice("应用资源无法加载，请检查安装包");}
    }
    private void notice(String msg){Toast.makeText(this,msg,Toast.LENGTH_LONG).show();}
    public final class Storage {
        @JavascriptInterface public synchronized String record(String op,String key,String value){
            if(!"library".equals(key)&&!"draft".equals(key))return null;
            AtomicFile file=new AtomicFile(new File(getNoBackupFilesDir(),key+".json"));
            try{
                if("read".equals(op)){
                    try{return new String(file.readFully(),StandardCharsets.UTF_8);}
                    catch(FileNotFoundException e){if(file.getBaseFile().exists())throw e;return "";}
                }
                if("write".equals(op)){
                    FileOutputStream out=file.startWrite();
                    try{out.write(value.getBytes(StandardCharsets.UTF_8));file.finishWrite(out);}
                    catch(IOException e){file.failWrite(out);throw e;}
                    return "ok";
                }
                if("export".equals(op)){
                    runOnUiThread(()->{
                        pendingExport=value;
                        Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType("application/json").putExtra(Intent.EXTRA_TITLE,"拾题备份-"+System.currentTimeMillis()+".json");
                        try{startActivityForResult(save,EXPORT);}
                        catch(ActivityNotFoundException e){pendingExport=null;notice("无法打开文件选择器");}
                    });
                    return "ok";
                }
            }catch(IOException e){return null;}
            return null;
        }
    }
    @Override protected void onActivityResult(int req,int result,Intent data){
        super.onActivityResult(req,result,data);
        if(req==PICK&&picker!=null){
            Uri[] files=WebChromeClient.FileChooserParams.parseResult(result,data);
            if(result==RESULT_OK&&data!=null&&data.getClipData()!=null){
                ClipData clip=data.getClipData();
                files=new Uri[clip.getItemCount()];
                for(int i=0;i<files.length;i++)files[i]=clip.getItemAt(i).getUri();
            }
            if(files!=null)for(Uri u:files)if(u==null||!"content".equals(u.getScheme())){files=null;break;}
            picker.onReceiveValue(files);picker=null;
        }
        if(req==EXPORT){
            String json=pendingExport;pendingExport=null;
            if(result!=RESULT_OK||data==null||data.getData()==null)return;
            if(json==null){notice("请重新导出备份");return;}
            Uri uri=data.getData();
            new Thread(()->{
                try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                    if(out==null)throw new IOException();
                    out.write(json.getBytes(StandardCharsets.UTF_8));out.flush();
                }catch(Exception e){runOnUiThread(()->notice("备份未写入，请检查可用空间"));return;}
                runOnUiThread(()->notice("已导出备份"));
            }).start();
        }
    }
    @Override public void onBackPressed(){
        view.evaluateJavascript("window.shitiBack && window.shitiBack()",answer->{
            if(!"true".equals(answer))moveTaskToBack(true);
        });
    }
    @Override protected void onDestroy(){
        if(picker!=null)picker.onReceiveValue(null);
        view.removeJavascriptInterface("Shiti");
        view.destroy();
        super.onDestroy();
    }
}
