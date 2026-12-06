import json, sys, subprocess, time, os, socket
from playwright.sync_api import sync_playwright
S = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RD = os.path.join(S, 'render')

def serve():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()
    p = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=RD, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8); return p, port

def render_all(scenes):
    """scenes: list of (out_png, cfg). Returns dict out_png -> anchors."""
    p, port = serve(); res = {}
    try:
        with sync_playwright() as pw:
            b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
            for out, cfg in scenes:
                W, H = cfg.get('size', [1600, 1100])
                pg = b.new_page(viewport={'width': W, 'height': H})
                msgs = []
                pg.on('console', lambda m: msgs.append(m.text))
                pg.on('pageerror', lambda e: msgs.append(str(e)))
                pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function('window.__ready === true', timeout=30000)
                anchors = pg.evaluate('cfg => window.renderScene(cfg)', cfg)
                pg.wait_for_function('window.__done === true', timeout=120000)
                pg.screenshot(path=out)
                if msgs: print(out, msgs[:5])
                res[out] = anchors; pg.close()
            b.close()
    finally:
        p.terminate()
    return res

if __name__ == '__main__':
    scenes = json.load(open(sys.argv[1]))
    print(json.dumps(render_all([(o, c) for o, c in scenes])))
