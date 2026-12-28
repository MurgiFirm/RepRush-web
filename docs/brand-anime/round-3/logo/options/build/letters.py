from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import json
f=TTFont('Kanit-BlackItalic.ttf');g=f.getGlyphSet();c=f.getBestCmap();cap=f['OS/2'].sCapHeight;s=100/cap
o={}
for w in ['REPRUSH','R']:
    x=0;out=[]
    for ch in w:
        n=c[ord(ch)];p=SVGPathPen(g,ntos=lambda v:f'{v:.2f}'.rstrip('0').rstrip('.'));g[n].draw(TransformPen(p,(s,0,0,-s,x,100)));out.append(p.getCommands());x+=g[n].width*s+1
    o[w]={'d':''.join(out),'w':round(x,2)}
o['angle']=f['post'].italicAngle
json.dump(o,open('letters.json','w'));print(cap,o['angle'],{k:v['w'] for k,v in o.items() if k!='angle'})
