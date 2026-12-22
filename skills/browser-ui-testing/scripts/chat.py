"""Config-driven driver for an in-product chat / assistant panel.

    python3 chat.py ask   panel.json "Show revenue by region as a bar chart" --tag bar
    python3 chat.py batch panel.json prompts.json --tag run1 [--agent "Agent label"]
    python3 chat.py reset panel.json [--agent "Agent label"]

panel.json (see references/panel-config.example.json):
    open_label      label of the button that opens the panel (optional)
    panel_root      tag name or CSS selector of the panel's root element (scopes text reads)
    input           CSS selector for the message box
    send_label      label of the send button
    clear_label     label of the clear-history / new-chat button (optional)
    confirm_label   exact label of the confirm button in the clear dialog (optional)
    agent_menu_label  label of the agent picker button (optional; "" = first unlabeled match is not supported, use a label)
    agent_check     CSS selector whose text shows the active agent (optional, e.g. "h2")
    skip_text       regex of boilerplate strings to ignore when deciding the answer is done
    retry_text      regex for transient errors after which the real answer may still arrive
    prompt_prefix   string prepended to every prompt (e.g. to force a routing/context hint)

prompts.json: [["tag", "prompt"], ...]
Results: $QA_DIR/chat_<tag>.json, canvases as $QA_DIR/ev/<tag>_*.png
"""
import argparse, json, os, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import browser as b


def load(path):
    with open(path) as f:
        return json.load(f)


def panel_text(cfg):
    return b.text(cfg.get("panel_root"), cfg.get("skip_text"))


def clear(cfg):
    if not cfg.get("clear_label"):
        return "no clear configured"
    b.click(cfg["clear_label"])
    time.sleep(1.5)
    if not cfg.get("confirm_label"):
        return "cleared"
    # Confirm dialogs often don't close themselves and ignore plain .click(): retry the full pointer sequence.
    for _ in range(4):
        if b.click(cfg["confirm_label"], last=True).startswith("clicked"):
            return "confirmed"
        time.sleep(1)
    return "confirm-not-found"


def pick_agent(cfg, label):
    if not (label and cfg.get("agent_menu_label")):
        return "skip"
    b.click(cfg["agent_menu_label"])
    time.sleep(2)
    r = b.click(label)
    time.sleep(2)
    # Switching agent usually does NOT apply to an existing conversation: clear again so the new agent answers.
    clear(cfg)
    time.sleep(3)
    if cfg.get("agent_check"):
        shown = b.js("const e=find(%s); return e?lab(e):'';" % json.dumps(cfg["agent_check"]))
        if label not in shown:
            return f"WARN agent header shows {shown!r}, wanted {label!r}"
    return r


def open_panel(cfg):
    if cfg.get("open_label") and "no-root" in panel_text(cfg):
        b.click(cfg["open_label"])
        time.sleep(4)


def reset(cfg, agent=None):
    open_panel(cfg)
    out = clear(cfg)
    time.sleep(3)
    if agent:
        out += " / " + pick_agent(cfg, agent)
    return out


def ask(cfg, prompt, tag, maxwait=150):
    full = cfg.get("prompt_prefix", "") + prompt
    typed = b.type_into(cfg["input"], full)
    time.sleep(1.5)
    sent = b.click(cfg["send_label"])
    before = time.time()
    final, secs = b.wait_stable(lambda: panel_text(cfg), maxwait=maxwait, min_len=len(full))
    # Some assistants flash a transient error, then deliver the real answer later: keep waiting a bit.
    if cfg.get("retry_text"):
        import re
        for _ in range(8):
            if not re.search(cfg["retry_text"], final or ""):
                break
            time.sleep(8)
            final = panel_text(cfg)
    secs = round(time.time() - before)
    time.sleep(8)  # canvases can still be drawing after the text settles
    files, blank = b.save_canvases(tag)
    return dict(tag=tag, prompt=full, typed=typed, sent=sent, secs=secs, text=final, files=files, blank=blank)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["ask", "batch", "reset"])
    ap.add_argument("config")
    ap.add_argument("arg", nargs="?")
    ap.add_argument("--tag", default="run")
    ap.add_argument("--agent")
    ap.add_argument("--skip", default="", help="comma-separated prompt tags to skip")
    a = ap.parse_args()
    cfg = load(a.config)
    if a.cmd == "reset":
        print(reset(cfg, a.agent))
        return
    prompts = [[a.tag, a.arg]] if a.cmd == "ask" else load(a.arg)
    skip = set(filter(None, a.skip.split(",")))
    results, out = [], f"{b.QA}/chat_{a.tag}.json"
    for i, (t, p) in enumerate(x for x in prompts if x[0] not in skip):
        print(reset(cfg, a.agent), flush=True)  # isolate every answer
        r = ask(cfg, p, t if a.cmd == "ask" else f"{a.tag}_{t}")
        results.append(r)
        print(r["tag"], r["secs"], "s", r["files"], "BLANK" if r["blank"] else "", flush=True)
        with open(out, "w") as f:
            json.dump(results, f, indent=1)
    print("saved", out)


if __name__ == "__main__":
    main()
