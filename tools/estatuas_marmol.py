from PIL import Image, ImageOps, ImageFilter, ImageChops
import numpy as np, sys
def estatua(src, dst, bronce=False):
    im=Image.open(src).convert('RGBA')
    a=np.array(im.split()[3])
    # quedarse con la mancha más grande (la persona principal)
    from scipy import ndimage
    lab,n=ndimage.label(a>128)
    if n>1:
        tam=ndimage.sum(np.ones_like(a),lab,range(1,n+1)); k=1+int(np.argmax(tam))
        a=np.where(lab==k,a,0).astype(np.uint8)
    g=np.array(ImageOps.autocontrast(im.convert('L'),cutoff=2)).astype(np.float32)/255
    g=0.35+0.65*g
    rng=np.random.default_rng(3); H,W=g.shape
    ruido=np.array(Image.fromarray((rng.random((H//48+2,W//48+2))*255).astype(np.uint8)).resize((W,H),Image.BICUBIC)).astype(np.float32)/255
    yy,xx=np.mgrid[0:H,0:W]
    vetas=np.abs(np.sin((xx*0.012+yy*0.02)+ruido*5))**30
    g=g*(1-0.10*vetas)
    if bronce: g2=g**1.3; col=np.stack([g2*0.62+0.05,g2*0.43+0.04,g2*0.24+0.03],-1)
    else: col=np.stack([g*0.97,g*0.95,g*0.92],-1)
    rgb=(np.clip(col,0,1)*255).astype(np.uint8)
    out=Image.fromarray(np.dstack([rgb,a]),'RGBA')
    out=out.crop(out.getbbox()); out.thumbnail((512,512)); out.save(dst)
    return out.size
for n,b in [('04_portero',True),('08_gafas_verdes',False),('14_gorro_amarillo',False),('17_campo',True),('22_saludo',False)]:
    print(n,estatua(f'est/{n}.png',f'est/m_{n}.png',b))
