"""Make dev/index.html: StoryWeave's own index.html (read from the RPGWeaver folder, never changed) with the Monsters
module added, so the module can be tried before it is merged. Test only; not shipped.
    python build_dev.py <storyweave folder>
"""
import os, re, sys

sw = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))
rel = os.path.relpath(sw, here).replace("\\", "/")
html = open(os.path.join(sw, "index.html"), encoding="utf-8").read()
html = re.sub(r'(href|src)="(css|js|fonts|icons)/', lambda m: m.group(1) + '="' + rel + "/" + m.group(2) + "/", html)
html = html.replace("<!-- module styles: one line each, see MODULES.md -->",
                    '<!-- module styles: one line each, see MODULES.md -->\n<link rel="stylesheet" href="../../storyweave/css/mod-monsters.css">')
html = html.replace("</body>", '<script src="../mv/CQ_MonsterMotion.js"></script>\n<script src="../../storyweave/js/mod-monsters-model.js"></script>\n'
                    '<script src="../../storyweave/js/mod-monsters.js"></script>\n<script src="http-handle.js"></script>\n</body>')
open(os.path.join(here, "index.html"), "w", encoding="utf-8").write(html)
print("dev/index.html ->", rel)
