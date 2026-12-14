"""Index only the uploaded folder. Keep the private index out of HTML and the skill."""
import argparse, hashlib, json, re, shutil, subprocess, sys, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

def sha(path):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for b in iter(lambda:f.read(1048576),b''): h.update(b)
    return h.hexdigest()

def write(path,obj):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

def read(path):return json.loads(path.read_text(encoding='utf-8-sig'))

def xml_blocks(raw):
    x=ET.fromstring(raw)
    return [''.join(t.text or '' for t in a.iter() if t.tag.endswith('}t')).strip()
            for a in x.iter() if a.tag.endswith('}p')]

def extract(p):
    ext=p.suffix.lower()
    if ext in ('.md','.txt','.csv','.tsv'):
        return '段',[s.strip() for s in re.split(r'\n[ \t]*\n|\f',p.read_text(encoding='utf-8-sig')) if s.strip()]
    if ext in ('.png','.jpg','.jpeg','.webp'):return '图',['']
    if ext=='.pdf':
        if shutil.which('pdftotext'):
            x=subprocess.run(['pdftotext','-layout','-enc','UTF-8',str(p),'-'],capture_output=True,timeout=200)
            if x.returncode==0:
                pages=x.stdout.decode('utf8').replace('\r','').split('\f')
                if pages and not pages[-1].strip():pages.pop()
                if pages:return '页',[s.strip() for s in pages]
        try: import pymupdf
        except ImportError: raise ValueError('请安装 PyMuPDF，或提供可用的 pdftotext')
        with pymupdf.open(p) as doc:
            if doc.needs_pass:raise ValueError('PDF 已加密')
            return '页',[page.get_text(sort=True).strip() for page in doc]
    if ext in ('.docx','.pptx'):
        with zipfile.ZipFile(p) as z:
            if ext=='.docx':return '段',[s for s in xml_blocks(z.read('word/document.xml')) if s]
            names={e.attrib['Id']:e.attrib['Target'] for e in ET.fromstring(z.read('ppt/_rels/presentation.xml.rels'))}
            slides=ET.fromstring(z.read('ppt/presentation.xml')).findall('.//{*}sldId')
            targets=[names[next(v for k,v in item.attrib.items() if k.endswith('}id'))] for item in slides]
            return '幻灯片',['\n'.join(xml_blocks(z.read(t.lstrip('/') if t.startswith('/') else 'ppt/'+t))).strip() for t in targets]
    raise ValueError('此格式需先转换或人工查看')

def role(name):
    for kind,rx in [('答案','答案|题解|answer'),('教师','教师|老师|复习提纲|teacher|范围'),('试题','历年|往年|试卷|习题|真题|past|exam'),('教材','教材|课本|textbook')]:
        if re.search(rx,name,re.I):return kind
    return '其他'

def prepare(root,work):
    root=root.resolve();work=work.resolve()
    if not root.is_dir() or root==work:raise ValueError('资料目录和工作目录必须不同，且资料目录必须存在')
    if root.is_relative_to(work) and root==work/'figures':raise ValueError('资料与输出重叠')
    files={};issues=[]
    for p in sorted(root.rglob('*')):
        if not p.is_file() or not p.resolve().is_relative_to(root) or p.is_symlink():continue
        if work.is_relative_to(root) and p.resolve().is_relative_to(work):continue
        key=p.relative_to(root).as_posix()
        if any(s.startswith(('.','~$')) for s in p.relative_to(root).parts):continue
        try:
            unit,pages=extract(p)
            if not pages:raise ValueError('未发现内容')
            digest=sha(p)
        except Exception as err:
            issues.append([key,str(err)]);continue
        visual=[j for j,s in enumerate(pages,1) if len(re.sub(r'\s','',s))<8 or '\ufffd' in s]
        files[key]=dict(sha256=digest,kind=role(key),unit=unit,pages=pages,visual=visual)
        print(f'{key}  {len(pages)} {unit}  建议回看 {len(visual)} 处')
    write(work/'sources.json',dict(root=str(root),files=files,issues=issues))
    if issues: print('未解析',json.dumps(issues,ensure_ascii=False))
    if not files:raise ValueError('没有可用资料。查看 sources.json 中的 issues 并补充材料')
    print('已索引',len(files),'份。请核对版本、类别及扫描页。')
    return files

if __name__=='__main__':
    for output in (sys.stdout,sys.stderr):
        if hasattr(output,'reconfigure'):output.reconfigure(encoding='utf-8')
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('materials',type=Path);cli.add_argument('work',type=Path)
    a=cli.parse_args()
    try:prepare(a.materials,a.work)
    except (OSError,ValueError) as err:sys.exit(str(err))
