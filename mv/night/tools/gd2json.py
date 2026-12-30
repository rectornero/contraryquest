# Pull `const NAME := {...}` / [...] literals out of a GDScript file as JSON. Usage: gd2json.py file NAME...
import re, sys, json
src = open(sys.argv[1], encoding='utf-8').read()
def grab(name):
    m = re.search(r'^const ' + name + r'\s*:?=\s*', src, re.M)
    if not m: raise SystemExit('no ' + name)
    i = m.end(); depth = 0; out = []; instr = False
    while True:
        c = src[i]
        if instr:
            out.append(c)
            if c == '\\': out.append(src[i+1]); i += 2; continue
            if c == '"': instr = False
        elif c == '"': instr = True; out.append(c)
        elif c == '#':
            while src[i] != '\n': i += 1
            continue
        else:
            out.append(c)
            if c in '{[(': depth += 1
            elif c in '}])':
                depth -= 1
                if depth == 0: break
        i += 1
    t = ''.join(out)
    t = re.sub(r'Color\(([^)]*)\)', lambda m: '[' + m.group(1) + ']', t)
    t = re.sub(r'Vector2\(([^)]*)\)', lambda m: '[' + m.group(1) + ']', t)
    t = re.sub(r'\btrue\b', 'true', t); t = re.sub(r'\bINF\b', '1e9', t)
    t = re.sub(r',(\s*[}\]])', r'\1', t)
    t = re.sub(r'(?<=[\[\s,:])(-?)\.(\d)', r'\g<1>0.\2', t)
    return json.loads(t)
print(json.dumps({n: grab(n) for n in sys.argv[2:]}, indent=1))
