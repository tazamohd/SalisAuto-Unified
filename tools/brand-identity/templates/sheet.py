import sys, glob, os
d, out, cols = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 4
allf = glob.glob(f"{d}/*.png"); fs = sorted(f for f in allf if "@2x" not in f or f.replace("@2x", "") not in allf)
cells = "".join(f'<div style="background:#e9edf3;padding:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px">'
                f'<img src="{os.path.abspath(f)}" style="max-width:100%;max-height:300px;box-shadow:0 2px 10px rgba(0,0,0,.18)">'
                f'<div style="font:10px monospace;color:#556;text-align:center">{os.path.basename(f)[:-4]}</div></div>' for f in fs)
open(out, "w").write(f'<body style="margin:0;background:#fff"><div style="display:grid;grid-template-columns:repeat({cols},1fr);gap:6px;padding:6px">{cells}</div></body>')
