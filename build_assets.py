import server
from zipfile import ZipFile,ZIP_DEFLATED
import openpyxl
from openpyxl.styles import Font,PatternFill,Alignment
from openpyxl.utils import get_column_letter

def build():
    w=openpyxl.Workbook()
    s=w.active
    s.title="导入示例"
    rows=[
        ["题号","题型","题干","A","B","C","D","正确答案","我的答案","解析"],
        [1,"单选题","哪个数是质数？","4","5","6","8","B","A","5 只有 1 和 5 两个正因数。"],
        [2,"多选题","哪些数是偶数？","2","3","4","5","AC","AC","2 和 4 都可以被 2 整除。"],
        [3,"判断题","0 是正数。","","","","","错误","","0 既不是正数也不是负数。"]]
    for row in rows:
        s.append(row)
    for i,n in enumerate([10,15,36,16,16,16,16,16,16,42]):
        s.column_dimensions[get_column_letter(i+1)].width=n
    for row in s.rows:
        s.row_dimensions[row[0].row].height=32
        for c in row:
            c.font=Font(name="Microsoft YaHei",size=11,bold=c.row==1,color="FFFFFF" if c.row==1 else "193B33")
            c.fill=PatternFill("solid",fgColor="176656" if c.row==1 else "EBF4F0" if c.row%2==0 else "FFFFFF")
            c.alignment=Alignment(vertical="center",wrap_text=True)
    s.freeze_panes="D2"
    w.save('web/template.xlsx')
    with ZipFile("web/extension.zip","w",ZIP_DEFLATED) as z:
        for f in (server.ROOT/"extension").glob("*"):
            z.write(f,f.name)

if __name__=='__main__':
    build()
