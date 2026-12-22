"""Drive a real, already-signed-in browser tab through AppleScript + JS (macOS, Chromium browsers).

Every helper walks open shadow roots recursively, so it works on web-component UIs.
Same-origin iframes are walked too (via contentDocument).

    import browser as b
    b.nav("https://app.example.com/home")
    print(b.controls())                      # visible buttons/inputs with labels and positions
    b.click("Open assistant")                # by aria-label / title / text (exact)
    b.type_into('textarea[aria-label^="Message"]', "hello")
    print(b.text("my-chat-panel"))           # leaf text under a root element (tag or CSS selector)
    b.save_canvases("smoke")                 # export every <canvas> to PNG under $QA_DIR/ev/

CLI: python3 browser.py controls | text [root] | canvases <tag> | nav <url> | click <label> | js <file>
"""
import base64, json, os, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
QA = os.environ.get("QA_DIR", "/tmp/qa-ui")
os.makedirs(QA + "/ev", exist_ok=True)

# Shared prelude: deep(root) yields every element in the document, through shadow roots and same-origin iframes.
PRELUDE = r"""
function deep(root, out){ out=out||[]; root.querySelectorAll('*').forEach(e=>{ out.push(e);
  if(e.shadowRoot) deep(e.shadowRoot,out);
  if(e.tagName==='IFRAME'){ try{ if(e.contentDocument) deep(e.contentDocument,out);}catch(_){} } }); return out; }
function vis(e){ const r=e.getBoundingClientRect(); return r.width>0&&r.height>0; }
function lab(e){ return ((e.getAttribute&&(e.getAttribute('aria-label')||e.getAttribute('title')))||e.value||e.textContent||'').trim().replace(/\s+/g,' '); }
function find(sel){ const s=sel.toUpperCase(); return deep(document).find(e=>e.tagName===s) || deep(document).find(e=>{try{return e.matches(sel)}catch(_){return false}}); }
function fire(e){ ['pointerdown','mousedown','pointerup','mouseup','click'].forEach(t=>e.dispatchEvent(new MouseEvent(t,{bubbles:true,composed:true,cancelable:true}))); }
"""


def js(body):
    """Run a JS expression body (wrapped in an IIFE with the prelude). Must `return` a string."""
    path = QA + "/_t.js"
    with open(path, "w") as f:
        f.write("(function(){" + PRELUDE + body + "\n})()")
    r = subprocess.run([HERE + "/runjs.sh", path], capture_output=True, text=True)
    if r.returncode and r.stderr:
        raise RuntimeError(r.stderr.strip())
    return r.stdout.strip()


def nav(url, wait=6):
    out = js("location.href=%s; return 'ok';" % json.dumps(url))
    time.sleep(wait)
    return out


def controls(limit=4000):
    """List visible interactive elements: TAG:label@x,y. Use this to discover selectors and labels."""
    return js(r"""
const o=[]; deep(document).forEach(e=>{ const role=e.getAttribute&&e.getAttribute('role');
  if(/^(BUTTON|INPUT|TEXTAREA|SELECT|A)$/.test(e.tagName)||/^(button|menuitem|radio|tab|option|combobox)$/.test(role||'')){
    if(!vis(e)) return; const r=e.getBoundingClientRect();
    o.push(e.tagName.toLowerCase()+(role?'['+role+']':'')+':'+lab(e).slice(0,50)+'@'+Math.round(r.x)+','+Math.round(r.y)); }});
return [...new Set(o)].join('\n').slice(0,%d);""" % limit)


def click(label, contains=False, last=False):
    """Click the visible element whose aria-label/title/text equals (or contains) label.
    Dispatches the full pointer sequence, which some frameworks need instead of .click()."""
    return js(r"""
const want=%s, contains=%s, last=%s;
const hits=deep(document).filter(e=>vis(e) && (/^(BUTTON|A|INPUT)$/.test(e.tagName)||(e.getAttribute&&e.getAttribute('role'))) &&
  (contains? lab(e).includes(want) : lab(e)===want));
if(!hits.length) return 'none'; const e=last?hits[hits.length-1]:hits[0]; fire(e); return 'clicked '+e.tagName;""" % (
        json.dumps(label), json.dumps(contains), json.dumps(last)))


def type_into(selector, value):
    """Set an input/textarea value the way frameworks notice: native setter + input event.
    (Plain el.value=... often leaves a Send button disabled.)"""
    return js(r"""
const el=find(%s); if(!el) return 'no-input';
const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
Object.getOwnPropertyDescriptor(proto,'value').set.call(el,%s); el.focus();
el.dispatchEvent(new Event('input',{bubbles:true,composed:true})); return 'typed';""" % (
        json.dumps(selector), json.dumps(value)))


def text(root=None, skip=None, limit=6000):
    """Leaf text under root (tag name or CSS selector; whole page if None), joined with ' ¦ '.
    skip: regex of boilerplate strings to drop (feedback buttons, disclaimers)."""
    return js(r"""
const r=%s? find(%s) : document; if(!r) return 'no-root';
const skip=%s? new RegExp(%s) : null; const t=[];
deep(r.shadowRoot||r).concat(r.shadowRoot?deep(r):[]).forEach(e=>{ if(e.children.length===0){ const s=(e.textContent||'').trim();
  if(s && !(skip&&skip.test(s))) t.push(s); }});
return [...t].join(' ¦ ').slice(0,%d);""" % (json.dumps(bool(root)), json.dumps(root), json.dumps(bool(skip)), json.dumps(skip or ""), limit))


def canvases(min_width=150):
    """Return [(WxH, base64png)] for every canvas wider than min_width, in page order (oldest first)."""
    out = js(r"""
const o=[]; deep(document).forEach(c=>{ if(c.tagName==='CANVAS' && c.width>%d){
  try{ o.push(c.width+'x'+c.height+'|'+c.toDataURL('image/png').split(',')[1]); }catch(err){ o.push('ERR|'+err.message); } }});
return o.join('\n');""" % min_width)
    return [tuple(l.split("|", 1)) for l in out.split("\n") if "|" in l]


def save_canvases(tag, min_width=150, blank_bytes=5000, retries=3, wait=8):
    """Export canvases to $QA_DIR/ev/<tag>_<n>_<WxH>.png. Retries while a large canvas looks blank:
    exporting right after the DOM settles can catch a canvas before it has drawn."""
    files, blank = [], False
    for _ in range(retries):
        files, blank = [], False
        for i, (dim, b64) in enumerate(canvases(min_width)):
            if dim == "ERR":
                files.append("ERR " + b64)  # tainted (cross-origin) canvas: toDataURL is blocked
                continue
            fn = f"{QA}/ev/{tag}_{i}_{dim}.png"
            with open(fn, "wb") as f:
                f.write(base64.b64decode(b64))
            files.append(fn)
            w = int(dim.split("x")[0])
            if w >= 400 and len(b64) < blank_bytes:
                blank = True
        if not blank:
            break
        time.sleep(wait)
    return files, blank


def wait_stable(probe, interval=6, stable_polls=3, maxwait=150, min_len=0):
    """Poll probe() until its output is unchanged stable_polls times in a row. Returns (output, seconds)."""
    t0, last, n, cur = time.time(), None, 0, None
    while time.time() - t0 < maxwait:
        time.sleep(interval)
        try:
            cur = probe()
        except Exception:
            continue
        n = n + 1 if (cur == last and len(cur or "") > min_len) else 0
        last = cur
        if n >= stable_polls:
            break
    return cur, round(time.time() - t0)


if __name__ == "__main__":
    cmd, args = (sys.argv[1] if len(sys.argv) > 1 else "controls"), sys.argv[2:]
    if cmd == "controls":
        print(controls())
    elif cmd == "text":
        print(text(args[0] if args else None))
    elif cmd == "canvases":
        print(save_canvases(args[0] if args else "page"))
    elif cmd == "nav":
        print(nav(args[0]))
    elif cmd == "click":
        print(click(args[0]))
    elif cmd == "js":
        print(js(open(args[0]).read()))
    else:
        sys.exit(__doc__)
