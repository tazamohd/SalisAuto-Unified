import cairosvg, json, os, sys
from concurrent.futures import ProcessPoolExecutor
K='kit'
idx=json.load(open(f'{K}/logo_index.json'))
def job(rel):
    src=f'{K}/{rel}'; base=os.path.basename(rel)[:-4]; lock=rel.split('/')[1]
    out=[]
    for kind in ('pdf','eps'):
        d=f'{K}/logo/{lock}/{kind}'; os.makedirs(d,exist_ok=True)
        getattr(cairosvg,f'svg2{kind}')(url=src,write_to=f'{d}/{base}.{kind}'); out.append(kind)
    d=f'{K}/logo/{lock}/png'; os.makedirs(d,exist_ok=True)
    for w in (1024,4096,8192):
        cairosvg.svg2png(url=src,write_to=f'{d}/{base}_{w}px.png',output_width=w)
    return rel
with ProcessPoolExecutor(os.cpu_count()) as ex:
    for i,r in enumerate(ex.map(job,idx)): 
        if i%10==0: print(i,r,flush=True)
