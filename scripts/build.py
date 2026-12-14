"""Generate a private review queue and a standalone public HTML only from reviewed data."""
import ast, base64, hashlib, json, re, sys, argparse, operator, unicodedata
from fractions import Fraction
from pathlib import Path
from html import escape
from prepare import read,write,sha
from figures import make,need
ASSETS=Path(__file__).resolve().parent.parent/'assets'

def digest(obj):
    return hashlib.sha256(json.dumps(obj,ensure_ascii=False,sort_keys=True,allow_nan=False).encode()).hexdigest()

def norm(s):return re.sub(r'\s+','',unicodedata.normalize('NFC',s))
def clean(s):
    need(isinstance(s,str) and s.strip() and not re.fullmatch(r'(TODO|待核|待确认|待补|略|同上|\.{3}|…+)',s.strip(),re.I),'文本缺失或含占位符')
    return s.strip()

def calc(expr):
    """Decimal literals and rational operators only. Never evaluate arbitrary code."""
    need(isinstance(expr,str) and 0<len(expr)<=180 and re.fullmatch(r'[0-9+*/(). \-]+',expr),'算式只能含十进制数字、四则运算和括号')
    try:tree=ast.parse(expr.strip(),mode='eval').body
    except SyntaxError:raise ValueError('算式语法错误')
    ops={ast.Add:operator.add,ast.Sub:operator.sub,ast.Mult:operator.mul,ast.Div:operator.truediv}
    def rec(n):
        if isinstance(n,ast.Constant) and type(n.value) in (int,float):
            return Fraction(ast.get_source_segment(expr.strip(),n))
        if type(n)==ast.BinOp and type(n.op) in ops:return ops[type(n.op)](rec(n.left),rec(n.right))
        if type(n)==ast.UnaryOp and type(n.op) in (ast.USub,ast.UAdd):return (-1 if type(n.op)==ast.USub else 1)*rec(n.operand)
        raise ValueError('算式含不支持的运算符')
    return rec(tree)

def fields(obj,required,optional=''):
    need(type(obj)==dict,'需要对象')
    missing=set(required.split())-set(obj);unknown=set(obj)-set((required+' '+optional).split())
    need(not missing and not unknown,f'缺字段 {sorted(missing)}，未知字段 {sorted(unknown)}')
def many(a):need(type(a)==list and a,'需要非空列表');return a
def checkq(q):
    fields(q,'id type prompt answer solution refs','options expr figure')
    clean(q['prompt']);clean(q['solution'])
    mode=q['type'];ans=q['answer']
    need(mode in ('single','multi','blank','self'),'题型必须为 single、multi、blank 或 self')
    if mode in ('single','multi'):
        opts=many(q.get('options'))
        need(2<=len(opts)<=10 and len(set(norm(clean(s)) for s in opts))==len(opts),'选项数不合理或选项重复')
        answers=[ans] if mode=='single' else many(ans)
        need(all(s in opts for s in answers) and len(answers)==len(set(answers)),'答案要和选项原文完全一致，不能用选项编号')
        if mode=='multi':need(len(ans)>=2,'多选题至少两个正确项')
    else:
        need('options' not in q,'非选择题不应有选项')
        if mode=='blank':
            for a in many(ans):clean(a)
        else:clean(ans)
    if 'expr' in q:
        need(mode in ('single','blank'),'算式核对只适用于数字单选或填空')
        v=calc(q['expr'])
        for x in ([ans] if mode=='single' else ans):
            need(Fraction(x)==v,f'重新计算结果为 {v}，与答案 {x} 不符')

def review_matches(q,actual):
    expected=q['answer']
    if q['type']=='multi':return type(actual)==list and sorted(actual)==sorted(expected)
    if q['type']=='blank':return isinstance(actual,str) and actual in expected
    if q['type']=='self':return isinstance(actual,str) and len(actual.strip())>=3
    return actual==expected

def inline(payload):
    vendor=ASSETS/'katex'
    text=lambda p:p.read_text('utf-8')
    js=lambda p:text(p).replace('</script','<\\/script')
    def font(m):
        name=m[1];file=vendor/name
        return 'src:url(data:font/woff2;base64,'+base64.b64encode(file.read_bytes()).decode()+') format("woff2")'
    css=re.sub(r'src:url\(fonts/([^()]+\.woff2)\)[^;}]*',font,text(vendor/'katex.min.css'))
    need('url(fonts/' not in css and 'data:font/' in css,'离线数学字体内联失败')
    raw=json.dumps(payload,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c').replace('>',r'\u003e').replace('&',r'\u0026')
    head='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
    head+='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; font-src data:; script-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">'
    head+=f'<title>{escape(payload["title"])}</title><style>{css}\n{text(ASSETS/"style.css")}</style>'
    head+='<body><header></header><main id="main" tabindex="-1"></main><dialog><section id="panel"></section></dialog><div id="notice" role="status" hidden></div><input type="file" hidden id="restore" accept=".json">'
    head+='<template id="logo">'+text(ASSETS/'mark.svg')+'</template><script type="application/json" id="course-data">'+raw+'</script>'
    for lib in (vendor/'katex.min.js',vendor/'auto-render.min.js',ASSETS/'art.js',ASSETS/'app.js'):
        head+='\n<script>'+js(lib)+'</script>'
    return head+'\n<!-- KaTeX\n'+text(vendor/'LICENSE')+' -->\n</body></html>'

def compile_course(work,action):
    src=read(work/'sources.json');root=Path(src['root']).resolve()
    files=src['files'];raw=read(work/'course.json')
    fields(raw,'id title courses pending','labels')
    labels=raw.get('labels',{})
    need(type(labels)==dict and set(labels)<=set(files),'labels 引用了未知文件')
    for name,x in files.items():
        p=(root/name).resolve()
        need(p.is_relative_to(root) and p.is_file() and sha(p)==x['sha256'],f'{name} 已变动，重新索引并复核')
    ids=set();used=set();queue={};blind=[];issues=[];detail=[];artifacts=[]
    def ident(x):
        id_=x['id']
        need(type(id_)==str and re.fullmatch('[a-z][a-z0-9_-]{0,62}',id_) and id_ not in ['constructor','prototype'] and id_ not in ids,f'ID 不合法或重复 {id_}')
        ids.add(id_);return id_
    def refs(x):
        shown=[];has_image=False
        for name,page,snippet in many(x['refs']):
            need(name in files,f'找不到来源 {name}')
            item=files[name]
            need(type(page)==int and 1<=page<=len(item['pages']),f'{name} 页或段号不在范围内')
            sn=clean(snippet);note=sn.startswith('@visual ')
            if note:
                need(len(sn)>12,'图像证据须注明可辨识的位置和具体内容');has_image=True
            else:
                need(len(norm(sn))>=4 and norm(sn) in norm(item['pages'][page-1]),f'{name} 第 {page} {item["unit"]} 未找到原文「{sn[:36]}」')
            used.add(name)
            label=clean(labels.get(name,item['kind']+' '+str(list(files).index(name)+1)))
            need('/' not in label and '\\' not in label,'公开资料名不可包含路径')
            shown.append(f'{label} · 第 {page} {item["unit"]}')
        return list(dict.fromkeys(shown)),has_image

    def unit(x,where,is_q,context):
        uid=ident(x)
        try:
            if is_q:checkq(x)
            else:
                fields(x,'id title chapter minutes core summary body refs questions','figure')
                for key in ['title','chapter','summary','body']:clean(x[key])
                need(type(x['core']) is bool and type(x['minutes']) is int and 1<=x['minutes']<=1440,'core 或 minutes 不合法')
                need(type(x['questions'])==list,'questions 应为列表')
            citation,visual=refs(x)
            prompt=x['prompt'] if is_q else x['body']
            if re.search(r'如图所示|如[下右左上]图|根据[下右左上]图|见[下左右上]图|根据图[一二三四五六七八九十0-9]|读图回答',prompt):
                need('figure' in x,'内容依赖图形，须补入原图或移至待核项')
            public={k:v for k,v in x.items() if k not in ('refs','figure','expr','questions')}
            public['refs']=citation
            local={k:v for k,v in x.items() if k!='questions'}
            image_hash=''
            if 'figure' in x:
                f=x['figure']
                if f.get('type')=='step' and not visual:
                    dimensions={float(n) for n in re.findall(r'(?<![\d.])(?:\d+\.\d+|\d+)(?![\d.])',' '.join(r[2] for r in x['refs']))}
                    for dim in ('length','depth','height','split','low'):
                        need(f[dim] in dimensions,'尺寸 '+dim+' 在摘录中找不到，核对原图与单位后补充证据')
                if f.get('type')=='crop':
                    need(any([f['source'],f['page']]==r[:2] for r in x['refs']),'原图必须同时给出来源页')
                ext,im=make(f,root,files)
                image_hash=hashlib.sha256(im).hexdigest()
                mime='image/svg+xml' if ext=='svg' else 'image/png'
                public['figure']={'caption':f['caption'],'url':'data:'+mime+';base64,'+base64.b64encode(im).decode('ascii')}
                artifacts.append((f'{uid}.{ext}',im));visual=True
            proof=[(n,files[n]['sha256'],digest(files[n]['pages'][page-1])) for n,page,s in x['refs']]
            fingerprint=digest([context,local,citation,proof,image_hash])
            row={'fingerprint':fingerprint,'decision':'hold','basis':''}
            if is_q:row['result']=[] if x['type']=='multi' else ''
            if visual:row['visual']=''
            queue[uid]=row
            entry={k:v for k,v in local.items() if k not in ('solution','answer','expr')}
            if is_q:
                entry.pop('refs',None)
                blind.append(dict(location=where.split(' / ')[0],item=entry))
            detail.append((uid,where,citation,visual))
            return public
        except (ValueError,KeyError,TypeError,ZeroDivisionError,IndexError) as e:raise ValueError(f'{where} / {uid}  {e}') from e
    pid=ident(raw);book={'id':pid,'title':clean(raw['title']),'courses':[]}
    pending=raw['pending'];need(type(pending)==list,'pending 应为列表')
    for s in pending:clean(s)
    for c in many(raw['courses']):
        fields(c,'id title topics')
        co={'id':ident(c),'title':clean(c['title']),'topics':[]}
        for a in many(c['topics']):
            ctx=[pid,c['id'],c['title']]
            t=unit(a,c['title'],False,ctx)
            ctx+=[t['id'],t['title'],t['chapter'],queue[t['id']]['fingerprint']]
            t['questions']=[unit(q,c['title']+' / '+t['title'],True,ctx) for q in a['questions']]
            co['topics'].append(t)
        book['courses'].append(co)
    book['version']=digest(book)[:20]
    for path,im in artifacts:
        (work/'figures').mkdir(exist_ok=True);(work/'figures'/path).write_bytes(im)
    write(work/'review-template.json',queue);write(work/'blind.json',blind)
    topics=sum(len(c['topics']) for c in book['courses'])
    log=[f'# {book["title"]} · 私有核验记录','',f'{len(book["courses"])} 门课，{topics} 个考点，{len(queue)-topics} 道题，{len(artifacts)} 张图。','',
         '## 原始材料','']
    for n,f in files.items():
        mark='已引用' if n in used else '未引用'
        public_label=labels.get(n,f['kind']+' '+str(list(files).index(n)+1))
        log.append(f'- {public_label} ← {n} · {mark} · {len(f["pages"])} {f["unit"]} · 需回看单元 {f["visual"] or "无自动提示"}')
    log+=['','## 资料缺口与待核项','']
    gaps=pending+['未提取 '+n+' '+str(r) for n,r in src['issues']]
    for kind in ['教材','教师','试题']:
        if not any(f['kind']==kind for f in files.values()):gaps.append('按文件名未识别出'+kind+'类资料，请确认范围。')
    log+=['- '+x for x in gaps] or ['未登记缺口。']
    log+=['','## 逐项记录','']
    reviewed=read(work/'review.json') if (work/'review.json').exists() else {}
    need(type(reviewed)==dict,'review.json 须为对象')
    questions={q['id']:q for c in book['courses'] for a in c['topics'] for q in a['questions']}
    for uid,where,cites,visual in detail:
        r=reviewed.get(uid,{})
        errors=[]
        if type(r)!=dict or r.get('fingerprint')!=queue[uid]['fingerprint']:errors.append('缺复核或版本已变');r={}
        if r.get('decision')!='pass' or not isinstance(r.get('basis'),str) or len(r['basis'].strip())<8:errors.append('须附具体核验过程')
        if uid in questions:
            if not review_matches(questions[uid],r.get('result')):errors.append('复算或复答与答案不一致')
        if visual and (not isinstance(r.get('visual'),str) or len(r['visual'].strip())<8):errors.append('须回看原图并记录比对结论')
        if errors:issues.append(uid+' '+'，'.join(errors))
        status='待核' if errors else '已有复核记录'
        log+=['',f'### {uid} · {where} · {status}',*['- '+x for x in cites],str(r.get('basis','')),str(r.get('visual',''))]
    log+=['','## 构建检查','',*issues,'','脚本只检查来源定位、结构、显式算式与复核记录。语义、读图和评分依据仍需逐项审阅。']
    (work/'report.md').write_text('\n'.join(log),encoding='utf8')
    print(f'{topics} 个考点，{len(questions)} 道题，{len(artifacts)} 张图，{len(issues)} 项待复核，{len(gaps)} 项资料提示')
    if action=='inspect':print('查看 blind.json、figures、report.md。复核结果填到 review.json。');return
    need(not issues,'阻止发布\n'+'\n'.join(issues[:15])+'\n请查看 report.md。旧版 HTML 未更新。')
    out=work/'index.html'
    text=inline(book)
    tmp=work/'index.html.tmp';tmp.write_text(text,encoding='utf8');tmp.replace(out)
    print('生成',out,'版本',book['version'])

if __name__=='__main__':
    for output in (sys.stdout,sys.stderr):
        if hasattr(output,'reconfigure'):output.reconfigure(encoding='utf-8')
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('action',choices=['inspect','build']);p.add_argument('work',type=Path)
    a=p.parse_args()
    try:compile_course(a.work.resolve(),a.action)
    except (ValueError,KeyError,OSError,TypeError,ArithmeticError,AttributeError,ImportError) as e:sys.exit('检查失败  '+str(e))
