"""Use a single physical scale for all three projections. No arbitrary SVG or HTML from a course file."""
import base64,io,math
from html import escape
from pathlib import Path

def need(ok,msg):
    if not ok:raise ValueError(msg)

def number(v):
    need(type(v) in (int,float) and -1e10<=v<=1e10,'坐标或尺寸须为有限数')
    return v

def envelope(title,body,w,h):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" aria-label="{escape(title,quote=True)}">'
            f'<title>{escape(title)}</title><rect width="{w}" height="{h}" fill="#fcfdf9"/>'
            '<g font-family="system-ui,sans-serif" font-size="16" fill="#193c37" text-anchor="middle">'+body+'</g></svg>')

def line(x,y,u,v,c='#779c96',dash=''):
    return f'<path d="M{x:g} {y:g}L{u:g} {v:g}" fill="none" stroke="{c}" stroke-width="1.4" stroke-dasharray="{dash or "none"}"/>'

def txt(x,y,s):return f'<text x="{x:g}" y="{y:g}">{escape(str(s))}</text>'

def outline(points,ident):
    coords=' '.join(f'{x:.5f},{y:.5f}' for x,y in points)
    return f'<polygon data-view="{ident}" points="{coords}" stroke="#105a50" stroke-width="2.4" fill="#d8efe7"/>'

def step(f):
    L,D,H,S,h=[number(f[k]) for k in ('length','depth','height','split','low')]
    need(0<S<L and 0<h<H and D>0,'阶梯体必须满足 0 < split < length、0 < low < height、depth > 0')
    scale=min(525/(L+D),403/(H+D))
    need(min(S,L-S,h,H-h,D)*scale>=18,'投影细节过密，需提供局部放大图或换用原图')
    x,y=84,76
    a,b,c=x+L*scale,x+S*scale,y+H*scale
    r=y+(H-h)*scale;left=a+95;right=left+D*scale
    top=c+108;bottom=top+D*scale
    body=''
    for X,Y in [(x,r),(a,y),(left,y),(right,y)]:body+=line(X,Y-4,X,55,'#bc985f')
    body+=line(39,y,b-5,y,'#bc985f')+line(39,c,x-5,c,'#bc985f')
    for X in [x,b,a]:body+=line(X,c,X,top,dash='5 5')
    for Y in [y,r,c]:body+=line(a,Y,left,Y,dash='5 5')
    body+=line(left,top,right,bottom,'#bf8128','6 4')
    for X,Y in [(left,top),(right,bottom)]:body+=line(a,Y,X,Y,dash='5 5')+line(X,c,X,Y,dash='5 5')
    # First angle, looking at the lower (left) end. Top view placed below the front.
    body+=outline([(x,c),(x,r),(b,r),(b,y),(a,y),(a,c)],'front')
    body+=outline([(x,top),(a,top),(a,bottom),(x,bottom)],'top')+line(b,top,b,bottom,'#105a50')
    body+=outline([(left,c),(left,y),(right,y),(right,c)],'left')+line(left,r,right,r,'#105a50')
    body+=txt((x+a)/2,29,'主视图')+txt((left+right)/2,29,'左视图')+txt((x+a)/2,bottom+39,'俯视图')
    for x0,x1,Y,v in [(x,a,61,L),(left,right,61,D),(x,b,c+32,S)]:
        body+=line(x0,Y,x1,Y,'#ac6d15')+txt((x0+x1)/2,Y-5,f'{v:g}')
        for xx in [x0,x1]:body+=line(xx-4,Y+5,xx+4,Y-5,'#ac6d15')
    for X,y0,y1,v in [(45,y,c,H),(a+38,r,c,h)]:
        body+=line(X,y0,X,y1,'#ac6d15')
        for yy in [y0,y1]:body+=line(X-4,yy+4,X+4,yy-4,'#ac6d15')
        body+=f'<g transform="translate({X-6:g} {(y0+y1)/2:g}) rotate(-90)">'+txt(0,0,f'{v:g}')+'</g>'
    body+=txt((left+right)/2,bottom+39,'mm')
    return envelope(f['caption'],body,760,math.ceil(bottom+65))

def chart(f):
    pts=f['points']
    need(type(pts)==list and 2<=len(pts)<=1000,'折线需要 2 至 1000 个数据点')
    need(all(type(p)==list and len(p)==2 for p in pts),'坐标须为 [x,y]')
    X=[number(x) for x,y in pts];Y=[number(y) for x,y in pts]
    need(all(a<b for a,b in zip(X,X[1:])),'折线的横坐标必须严格递增')
    lo,hi=min(0,min(Y)),max(0,max(Y))
    if lo==hi:hi=1
    need(all(isinstance(f.get(k),str) and 0<len(f[k])<=16 for k in ['xLabel','yLabel']),'请给出简明的横纵轴名称和单位')
    u=lambda x:116+484*(x-X[0])/(X[-1]-X[0])
    v=lambda y:316-242*(y-lo)/(hi-lo)
    fmt=lambda x:f'{x:.4g}'
    body=txt(348,35,f['yLabel'])+txt(350,389,f['xLabel'])
    need(len(set(fmt(X[0]+(X[-1]-X[0])*i/4) for i in range(5)))==5,'坐标精度不足，请换单位或改用原图')
    def ticks(a,b):
        n=int(b-a) if float(a).is_integer() and float(b).is_integer() and b-a<=6 else 4
        return [a+(b-a)*i/n for i in range(n+1)]
    for y in ticks(lo,hi):body+=line(116,v(y),600,v(y),'#d1e1d9')+txt(59,v(y)+5,fmt(y))
    for x in ticks(X[0],X[-1]):body+=txt(u(x),347,fmt(x))
    body+=line(116,74,116,316)+line(116,v(0),600,v(0))
    values=' '.join(f'{u(x):.5f},{v(y):.5f}' for x,y in pts)
    body+=f'<polyline points="{values}" stroke="#08765e" stroke-width="3.5" fill="none"/>'
    if len(pts)<45:
        for x,y in pts:body+=f'<circle cx="{u(x):g}" cy="{v(y):g}" r="4.8" fill="#bc6d12"/>'
    return envelope(f['caption'],body,680,406)

def crop(f,root,index):
    from PIL import Image,ImageOps
    name,unit=f['source'],f['page']
    need(name in index and type(unit)==int and 1<=unit<=len(index[name]['pages']),'原图页无效')
    p=(root/name).resolve()
    need(p.is_relative_to(root) and p.is_file(),'原图不在资料目录')
    x,y,r,b=map(number,f['crop'])
    need(0<=x<r<=1 and 0<=y<b<=1,'裁图的归一化边界无效')
    if p.suffix.lower()=='.pdf':
        import pymupdf as pdf
        with pdf.open(p) as doc:
            pg=doc[unit-1];w,h=pg.rect.width,pg.rect.height
            s=min(3,2500/max((r-x)*w,(b-y)*h))
            shot=pg.get_pixmap(matrix=pdf.Matrix(s,s),clip=pdf.Rect(x*w,y*h,r*w,b*h),colorspace=pdf.csRGB)
            im=Image.frombytes('RGB',(shot.width,shot.height),shot.samples)
    else:
        need(p.suffix.lower() in {'.png','.jpg','.jpeg','.webp'},'原图请提供 PDF 或图片')
        with Image.open(p) as src:
            im=ImageOps.exif_transpose(src);w,h=im.size
            im=im.crop((round(x*w),round(y*h),round(r*w),round(b*h))).convert('RGBA')
    need(min(im.size)>=90 and max(im.size)>=320,'裁图清晰度不足，请换原图')
    im.thumbnail((2500,2500));out=io.BytesIO();im.save(out,'PNG')
    return out.getvalue()

def make(f,root,index):
    kind=f.get('type');need(isinstance(f.get('caption'),str) and f['caption'].strip(),'图需要图注')
    keys={'step':'length depth height split low','line':'points xLabel yLabel','crop':'source page crop'}
    need(kind in keys,'图仅支持 step、line、crop')
    need(set(f)=={'type','caption',*keys[kind].split()},'图参数不全或有未知参数')
    if kind=='crop':return 'png',crop(f,root,index)
    return 'svg',(step(f) if kind=='step' else chart(f)).encode('utf8')
