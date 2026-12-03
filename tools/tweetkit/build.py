"""src/* + data.json + swarm.json + img.json -> index.html + swarm.js + img.js, published together."""
import json, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
BRAND = os.path.join(HERE, "..", "..", "frontend", "src", "components", "Brand.jsx")
brand = open(BRAND).read()
paths = {k: re.search(rf'{k}: "([^"]+)"', brand).group(1) for k in ("ink", "accent")}
src = lambda n: open(os.path.join(HERE, "src", n)).read()
# The swarm's and the scatter's geometry and charts are the site's own modules, inlined, so
# the cards and the Explore pages cannot drift apart. Each is import-free on purpose, except
# that one may import from a module inlined before it (`uses`), which it then reads from.
FRONTEND = os.path.join(HERE, "..", "..", "frontend", "src")
def inline(path, uses=None):
    code = open(os.path.join(FRONTEND, path)).read()
    for module, name in (uses or {}).items():
        code = re.sub(rf'^import \{{([^}}]+)\}} from "{re.escape(module)}";$', lambda m: f"const {{{m.group(1)}}} = {name};", code, flags=re.M)
    assert not re.search(r"^import ", code, re.M), f"{path} must stay import-free: build.py inlines it"
    names = re.findall(r"^export (?:function|const) (\w+)", code, re.M)
    return "(() => {\n" + re.sub(r"^export ", "", code, flags=re.M) + f"\nreturn {{ {', '.join(names)} }};\n}})()"
shared = (f"const SWARM_GEOMETRY = {inline('utils/swarm.js')};\nconst SWARM_PRESETS = {inline('constants/swarms.js')};\n"
          f"const SCATTER_GEOMETRY = {inline('utils/scatter.js', {'./swarm.js': 'SWARM_GEOMETRY'})};\n"
          f"const SCATTER_SITE = {inline('constants/scatters.js')};\n")
js = shared + "\n".join(src(n) for n in ("core.js", "recap.js", "preview.js", "weekly.js", "player.js", "playerpage.js", "pizza.js", "trio.js", "team.js", "explore.js", "viz.js", "swarm.js", "playerscatter.js", "app.js"))
data = open(os.path.join(HERE, "data.json")).read().replace("</", "<\\/")
img = open(os.path.join(HERE, "img.json")).read()
page = src("page.html")
# The two fonts as data URIs (fetch_img.py downloads them): one face per family with a weight range.
import base64
def face(family, file, weights):
    data = base64.b64encode(open(os.path.join(HERE, "fonts", file), "rb").read()).decode()
    return f'@font-face{{font-family:"{family}";src:url(data:font/woff2;base64,{data}) format("woff2");font-weight:{weights};font-style:normal;}}'
fonts = face("Inter", "Inter-latin.woff2", "400 800") + face("JetBrains Mono", "JetBrainsMono-latin.woff2", "500 800")
page = page.replace("__FONTS_JSON__", json.dumps(fonts)).replace("__FONTS__", fonts)
page = page.replace("__MARK__", json.dumps(paths)).replace("__DATA__", data).replace("__JS__", js)
# The images go in their own file beside the page (published with it): together they pass 16 MB.
open(os.path.join(HERE, "img.js"), "w").write("window.KIT_IMG = " + img + ";\n")
open(os.path.join(HERE, "swarm.js"), "w").write("window.KIT_SWARM = " + open(os.path.join(HERE, "swarm.json")).read() + ";\n")
out = os.path.join(HERE, "index.html")
open(out, "w").write(page)
# The publish wraps the page in a skeleton; local checks need one of their own.
open(os.path.join(HERE, "preview.html"), "w").write(
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head><body>' + page + "</body></html>")
print(", ".join(f"{name} {os.path.getsize(os.path.join(HERE, name)) // 1024} kB" for name in ("index.html", "img.js", "swarm.js")))
