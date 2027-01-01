"""按实际用字子集化思源黑体(Noto Sans CJK SC, OFL) + 拷贝 Montserrat(OFL)。需要 fonttools brotli"""
import glob, re, os, shutil, subprocess
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); O=f'{R}/src/fonts'; os.makedirs(O,exist_ok=True)
s=''.join(open(f,encoding='utf8').read() for f in glob.glob(f'{R}/src/*.js')+glob.glob(f'{R}/../03_*/放大*.srt')); ch=''.join(sorted(set(c for c in s if ord(c)>126)))+''.join(map(chr,range(32,127)))+'×–—·πεħ₀²，。、'
open('/tmp/ch.txt','w',encoding='utf8').write(ch)
for w,n in ((900,'Black'),(700,'Bold'),(500,'Medium'),(300,'Light')):
    subprocess.run(['pyftsubset',f'/usr/share/fonts/opentype/noto/NotoSansCJK-{n}.ttc','--font-number=2','--text-file=/tmp/ch.txt','--flavor=woff2',f'--output-file={O}/hs-{w}.woff2','--layout-features=kern,palt'],check=True)
for w in (900,700,500,300): shutil.copy(f'{R}/node_modules/@fontsource/montserrat/files/montserrat-latin-{w}-normal.woff2',f'{O}/mont-{w}.woff2')
print(len(ch),{f:os.path.getsize(f'{O}/{f}') for f in os.listdir(O)})
