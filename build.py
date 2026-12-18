#!/usr/bin/env python3
"""把 src/template.html + src/style.css + src/app.js 合并为单文件离线 index.html。"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent
tpl = (ROOT / "src" / "template.html").read_text(encoding="utf-8")
css = (ROOT / "src" / "style.css").read_text(encoding="utf-8")
parts = sorted((ROOT / "src").glob("app.part*.js"))
js = "\n".join(x.read_text(encoding="utf-8") for x in parts)
out = tpl.replace("/*__CSS__*/", css).replace("/*__JS__*/", js)
(ROOT / "index.html").write_text(out, encoding="utf-8")
print(f"built index.html: {len(out):,} chars, {out.count(chr(10)) + 1} lines")