"""Cut the green 3x2 sheets into transparent stickers with a chalk-white edge (her black hair vanishes on dark screens without it).
Run from build/: python cut_sprites.py  -> ../sprites/<name>.png, ../sprites/lift-strip.png, ../sprites/lift.webp, ../mood/<name>.jpg"""
import numpy as np
from PIL import Image, ImageFilter
SETS = dict(lift=['lift-1','lift-2','lift-3','lift-4','lift-5','lift-6'],
 **{'poses-a':['idle','wave','flex','cheer','sleep','sad'],'poses-b':['fire','point','clipboard','drink','trophy','run'],
    'faces':['face-smirk','face-laugh','face-shock','face-grit','face-wink','face-sleepy'],
    'avatars':['av-dev','av-nia','av-leo','av-mara','av-omar','av-yuki']})
def cell(sheet, i):
    a = np.asarray(sheet).astype(float); f = a[i//3*512:(i//3+1)*512, i%3*512:(i%3+1)*512]
    ex = f[...,1]-np.maximum(f[...,0], f[...,2]); al = 1-np.clip((ex-12)/170,0,1); al[al<.12]=0
    A = np.maximum(al,.05)[...,None]; c = np.clip((f-(1-A)*np.array([0,255,0]))/A,0,255)
    c[...,1] = np.where(al<1, np.minimum(c[...,1], np.maximum(c[...,0],c[...,2])), c[...,1])
    return Image.fromarray(np.dstack([c, al*255]).astype('uint8'),'RGBA')
def sticker(im, bust):
    p = Image.new('RGBA',(560,560)); p.paste(im,(24,24))
    m = p.getchannel('A').point(lambda v:255 if v>90 else 0).filter(ImageFilter.MaxFilter(19)).filter(ImageFilter.MaxFilter(17)).filter(ImageFilter.MinFilter(17)).filter(ImageFilter.GaussianBlur(2.2)).point(lambda v:max(0,min(255,(v-90)*4)))
    if bust:  # keep the flat bottom of a bust flush with whatever it sits on
        b = p.getchannel('A').point(lambda v:255 if v>90 else 0).getbbox()[3]; m.paste(0,(0,b-1,560,560))
    o = Image.new('RGBA',p.size,(247,243,234,0)); o.putalpha(m); o.alpha_composite(p) if not bust else o.alpha_composite(p.crop((0,0,560,b-1)))
    return o
for s, names in SETS.items():
    sh = Image.open(f'../sprites/sheets/{s}.png').convert('RGB'); fr = [sticker(cell(sh,i), s in('faces','avatars')) for i in range(6)]
    if s=='lift':
        bs=[f.getbbox() for f in fr]; b=(min(x[0] for x in bs),min(x[1] for x in bs),max(x[2] for x in bs),max(x[3] for x in bs))
        # shoes set the ground line, so she never slides between frames
        fr=[f.crop((b[0],x[3]-(b[3]-b[1]),b[2],x[3])) for f,x in zip(fr,bs)]
        w,h=fr[0].size; st=Image.new('RGBA',(w*6,h)); [st.paste(f,(i*w,0)) for i,f in enumerate(fr)]; st.save('../sprites/lift-strip.png')
        o=[0,1,2,3,4,5,4,2,0]; fr2=[fr[i] for i in o]; fr2[0].save('../sprites/lift.webp',save_all=True,append_images=fr2[1:],duration=[260,260,110,380,110,760,90,90,240],loop=0,quality=88)
    for n,f in zip(names,fr):
        f=f.crop(f.getbbox()) if s!='lift' else f; f=f.resize((round(f.width*.75),round(f.height*.75)),Image.LANCZOS)
        f.quantize(200,method=Image.Quantize.FASTOCTREE).save(f'../sprites/{n}.png',optimize=True); print(n,f.size,end=' ')
t=Image.open('../mood/tiles.png').convert('RGB')
for i,n in enumerate(['barbell','chalk','plates','gym','belt','street']): t.crop((i%3*512+3,i//3*512+3,(i%3+1)*512-3,(i//3+1)*512-3)).save(f'../mood/{n}.jpg',quality=88)
