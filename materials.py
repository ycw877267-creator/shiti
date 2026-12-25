import asyncio, base64, csv, io, os, re, subprocess, threading, zipfile
from pathlib import Path
from PIL import Image, ImageOps

pdf_lock = threading.Lock()
Image.MAX_IMAGE_PIXELS = 42000000

async def read_windows(data):
    from winrt.windows.media.ocr import OcrEngine
    from winrt.windows.globalization import Language
    from winrt.windows.graphics.imaging import BitmapDecoder
    from winrt.windows.storage.streams import InMemoryRandomAccessStream, DataWriter
    stream = InMemoryRandomAccessStream()
    writer = DataWriter(stream)
    writer.write_bytes(data)
    await writer.store_async()
    stream.seek(0)
    bitmap = await (await BitmapDecoder.create_async(stream)).get_software_bitmap_async()
    engine = OcrEngine.try_create_from_language(Language("zh-CN"))
    if not engine:
        raise ValueError("Windows 缺少简体中文 OCR 语言包")
    result = await engine.recognize_async(bitmap)
    # Each overlapping tile owns only the lines whose center falls inside its core.
    lines=[]
    for line in result.lines:
        boxes=[word.bounding_rect for word in line.words]
        if boxes:
            center=(min(b.y for b in boxes)+max(b.y+b.height for b in boxes))/2
            lines.append((center, line.text))
    return lines

def recognize(raw):
    im = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGB")
    im.thumbnail((2300, 30000))
    if im.width < 1250 and im.height < 6000:
        scale=min(2,1500/im.width)
        im=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.LANCZOS)
    groups = []
    for y in range(0, im.height, 2400):
        buf = io.BytesIO()
        overlap=120 if os.name=="nt" else 0
        top=max(0,y-overlap)
        im.crop((0, top, im.width, min(y+2400+overlap,im.height))).save(buf, "PNG")
        if os.name == "nt":
            result=asyncio.run(read_windows(buf.getvalue()))
            txt="\n".join(text for center,text in result if y<=center+top<y+2400)
        else:
            txt = subprocess.run(["tesseract","stdin","stdout","-l","chi_sim+eng"],input=buf.getvalue(),
                                 check=True,capture_output=True,timeout=90).stdout.decode()
        txt = re.sub(r'(?<=[\u3400-\u9fff]) +(?=[\u3400-\u9fff])', '', txt)
        groups.extend(txt.splitlines())
    return "\n".join(groups)

def extract(filename, data):
    ext = Path(filename).suffix.lower()
    stream = io.BytesIO(data)
    if ext in (".txt",".csv",".tsv"):
        try:
            txt = data.decode("utf-16" if data.startswith((b'\xff\xfe',b'\xfe\xff')) else "utf-8-sig")
        except UnicodeError:
            txt = data.decode("gb18030")
        if ext!=".txt":
            sep="\t" if ext==".tsv" or "\t" in txt.partition("\n")[0] else ","
            table=[row for row in csv.reader(io.StringIO(txt),delimiter=sep) if any(row)]
            if not table:
                raise ValueError("表格没有数据")
            return [dict(table=table)]
        return [dict(text=txt)]
    if ext in (".docx",".xlsx"):
        with zipfile.ZipFile(stream) as z:
            if sum(f.file_size for f in z.infolist()) > 60000000:
                raise ValueError("文件解压后过大，请分批导入")
    if ext == ".docx":
        import docx
        doc = docx.Document(stream)
        lines, pages = [], []
        for block in doc.iter_inner_content():
            if hasattr(block,"rows"):
                table=[[c.text.strip() for c in r.cells] for r in block.rows]
                if table and any(t in ("题目","题干","试题内容","问题","题目内容") for t in table[0]):
                    if lines:
                        pages.append(dict(text="\n".join(lines)))
                        lines=[]
                    pages.append(dict(table=table))
                else:
                    lines.extend(" ".join(r) for r in table)
            else:
                lines.append(block.text)
        if lines:
            pages.append(dict(text="\n".join(lines)))
        return pages
    if ext == ".xlsx":
        import openpyxl
        book = openpyxl.load_workbook(stream, read_only=True, data_only=True)
        pages = []
        for sheet in book:
            rows = [[str(v) if v is not None else "" for v in row] for row in sheet.values if any(v is not None for v in row)]
            if rows:
                pages.append(dict(table=rows,name=sheet.title))
        return pages
    if ext == ".pdf":
        import pypdfium2 as pdf
        pages = []
        with pdf_lock, pdf.PdfDocument(data) as doc:
            if len(doc)>100:
                raise ValueError("每批最多 100 页，请拆分 PDF")
            for i in range(len(doc)):
                try:
                    page = doc[i]
                    text = page.get_textpage().get_text_bounded().strip()
                    item = dict(text=text)
                    if len(text)<12:
                        im = page.render(scale=min(2.5,2300/max(page.get_size()))).to_pil()
                        buf = io.BytesIO()
                        im.convert("RGB").save(buf,"JPEG",quality=90)
                        item = dict(img="data:image/jpeg;base64,"+base64.b64encode(buf.getvalue()).decode())
                    pages.append(item)
                except Exception:
                    pages.append(dict(error=f"第 {i+1} 页读取失败，请单独截图"))
        return pages
    raise ValueError("请另存为 TXT、CSV、TSV、DOCX、XLSX、PDF 或截图")
