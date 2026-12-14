"""Build the bundled fictional course. This script never approves user content."""
import argparse,shutil,sys
from pathlib import Path
from prepare import prepare
from build import compile_course
if __name__=='__main__':
    if hasattr(sys.stdout,'reconfigure'):sys.stdout.reconfigure(encoding='utf-8')
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('out',type=Path,nargs='?',default=Path('demo-output'))
    dest=cli.parse_args().out.resolve()
    if dest.exists() and any(dest.iterdir()):sys.exit('请选择新的空目录，以免覆盖已有学习内容。')
    example=Path(__file__).resolve().parents[1]/'examples'
    prepare(example/'materials',dest)
    for f in ['course.json','review.json']:shutil.copyfile(example/f,dest/f)
    compile_course(dest,'build')
