"""Offline regression tests using only the fictional course and temporary files."""
import contextlib, io, json, shutil, sys, tempfile, unittest
from pathlib import Path
from xml.etree import ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from build import compile_course,calc
from prepare import prepare,read,write
from figures import step,chart

class CourseTest(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory();self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name);self.work=self.root/'work';self.material=self.root/'materials'
        shutil.copytree(ROOT/'examples/materials',self.material)
        with contextlib.redirect_stdout(io.StringIO()):prepare(self.material,self.work)
        self.d=read(ROOT/'examples/course.json');self.rev=read(ROOT/'examples/review.json')
        self.t=self.d['courses'][0]['topics'][0]
        self.q=self.t['questions'][0]
    def build(self,mode='build'):
        write(self.work/'course.json',self.d);write(self.work/'review.json',self.rev)
        with contextlib.redirect_stdout(io.StringIO()):compile_course(self.work,mode)
    def failBuild(self,rx):
        with self.assertRaisesRegex(ValueError,rx):self.build()
        self.assertFalse((self.work/'index.html').exists())
    def test_valid_and_private(self):
        self.build()
        s=(self.work/'index.html').read_text('utf8')
        for private in [str(self.root),'待核','样题册第 4 段','教材.md',self.rev['stack']['basis'],'url(fonts/','<script src=']:
            self.assertNotIn(private,s)
        self.assertIn('data:image/svg+xml;base64,',s)
        self.assertIn('data:font/woff2;base64,',s)
        self.assertIn('缺少原图',(self.work/'report.md').read_text('utf8'))
        blind=next(b['item'] for b in read(self.work/'blind.json') if b['item']['id']=='pop')
        self.assertTrue({'answer','refs','solution','expr'}.isdisjoint(blind))
    def test_bad_reference(self):
        self.q['refs'][0][1]=999;self.failBuild('范围')
    def test_fabricated_quote(self):
        self.q['refs'][0][2]='栈的规则是先进先出。';self.failBuild('未找到原文')
    def test_change_approved_answer(self):
        self.q['answer']='2';self.failBuild('版本已变')
    def test_review_disagreement(self):
        self.rev['pop']['result']='4';self.failBuild('复答与答案不一致')
    def test_review_missing(self):
        del self.rev['why'];self.failBuild('缺复核')
    def test_missing_visual(self):
        self.rev['steps']['visual']='';self.failBuild('原图')
    def test_stale_material(self):
        (self.material/'教材.md').write_text('修订版',encoding='utf8')
        self.failBuild('已变动')
    def test_duplicate(self):
        self.q['id']='stack';self.failBuild('重复')
    def test_miscalculation(self):
        self.d['courses'][1]['topics'][0]['questions'][0]['answer']=['21'];self.failBuild('22')
    def test_missing_drawing(self):
        self.q['prompt']='如图所示，请计算高度。';self.failBuild('依赖图形')
    def test_changed_dimension(self):
        self.d['courses'][1]['topics'][0]['figure']['low']=15;self.failBuild('尺寸 low')
    def test_no_answer_leak_in_blind_queue(self):
        self.build('inspect');items=read(self.work/'blind.json')
        self.assertEqual(len(items),5)
        for record in items:self.assertTrue({'refs','answer','solution','body','summary','expr'}.isdisjoint(record['item']))
    def test_invalid_dimensions(self):
        self.d['courses'][1]['topics'][0]['figure']['split']=66;self.failBuild('split')
    def test_bad_choice(self):
        self.q['options'][1]='2';self.failBuild('选项重复')
    def test_only_one_course(self):
        self.d['courses']=self.d['courses'][:1]
        self.build()
        s=(self.work/'index.html').read_text('utf8')
        self.assertIn('数据结构',s);self.assertNotIn('工程图样识读',s)
    def test_malicious_text_not_markup(self):
        self.d['title']='</script><img src=x onerror=alert(1)>'
        self.build()
        s=(self.work/'index.html').read_text('utf8')
        self.assertNotIn(self.d['title'],s)
    def test_fraction(self):
        self.assertEqual(calc('(0.1+0.2)*10'),3)
        for e in ['2**50000000','10//2','sum([1,2])','1/0']:
            with self.assertRaises((ValueError,ZeroDivisionError)):calc(e)
    def test_projection_geometry(self):
        for L,D,H,S,h in [(64,32,36,38,14),(81,23,62,29,44),(55.5,72,22.5,27.5,8)]:
            xml=step(dict(caption='视图',length=L,depth=D,height=H,split=S,low=h))
            coords={n.attrib['data-view']:[list(map(float,p.split(','))) for p in n.attrib['points'].split()] for n in ET.fromstring(xml).iter() if 'data-view' in n.attrib}
            f,t,l=[coords[n] for n in ('front','top','left')]
            scale=(f[4][0]-f[0][0])/L
            self.assertAlmostEqual(t[1][0],f[4][0],places=4)
            self.assertAlmostEqual(t[0][0],f[0][0],places=4)
            self.assertAlmostEqual(f[4][1],l[1][1],places=4)
            self.assertAlmostEqual(f[0][1],l[0][1],places=4)
            for got,n in [(t[2][1]-t[0][1],D),(l[2][0]-l[1][0],D),(f[0][1]-f[3][1],H),(f[2][0]-f[1][0],S),(f[0][1]-f[1][1],h)]:self.assertAlmostEqual(got,scale*n,places=4)
    def test_plot_order(self):
        with self.assertRaisesRegex(ValueError,'递增'):chart({'points':[[0,1],[0,5]]})
if __name__=='__main__':unittest.main()
