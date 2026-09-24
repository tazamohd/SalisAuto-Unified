import sys, shutil, os
import common, stationery
shutil.rmtree(common.HTML, ignore_errors=True)
parts = sys.argv[1:] or ["stationery"]
for p in parts: __import__(p).build()
common.save_manifest(); print(len(common.MANIFEST), "assets")
