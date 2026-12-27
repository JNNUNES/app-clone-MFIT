#!/usr/bin/env python3
"""Gera tokens.css a partir de tokens.json. Rodar depois de mudar os tokens."""
import json
from pathlib import Path

here = Path(__file__).parent
t = json.loads((here / "tokens.json").read_text(encoding="utf-8"))
v = {f"c-{k}": x for k, x in t["color"].items()}
v["font-sans"] = t["font"]["sans"]
for n, x in t["type"].items():
    v |= {f"fs-{n}": f"{x['size'] / 16}rem", f"lh-{n}": f"{x['line'] / 16}rem", f"fw-{n}": x["weight"]}
v |= {f"sp-{i}": f"{x}px" for i, x in enumerate(t["space"])}
v |= {f"r-{n}": f"{x}px" for n, x in t["radius"].items()}
v |= {f"size-{n}": f"{x}px" for n, x in t["size"].items()}
v["motion"] = t["motion"]
css = "/* Gerado por build.py. Nao editar a mao. */\n:root {\n  color-scheme: dark;\n"
css += "".join(f"  --{k}: {x};\n" for k, x in v.items()) + "}\n"
(here / "tokens.css").write_text(css, encoding="utf-8", newline="\n")
