"""Serve public site files only; never expose .private or source exports."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
import re

ROOT = Path(__file__).resolve().parents[1]

class PublicHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        name = unquote(urlsplit(self.path).path).lstrip('/') or 'index.html'
        if name == 'kusur-preview':
            # Only the preview marker is readable from file://, never the data.
            self.send_response(200)
            self.send_header('Content-Type', 'text/plain')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            if self.command == 'GET':
                self.wfile.write(b'kusur-preview')
            return None
        if not re.fullmatch(r'(?:assets/[^/]+\.(?:css|js|webp|svg)|assets/fonts/[^/]+\.woff2|data/[^/]+\.(?:json|csv)|(?:index|dictionary|statistics|corpus|texts|glossary|about)\.html)', name):
            self.send_error(404)
            return None
        target=(ROOT/name).resolve()
        if not target.is_relative_to(ROOT) or not target.is_file():
            self.send_error(404)
            return None
        return super().send_head()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port',type=int,default=8767)
    parser.add_argument('--open',action='store_true',help='Open the site in the default browser')
    args=parser.parse_args()
    server=ThreadingHTTPServer(('127.0.0.1',args.port),partial(PublicHandler,directory=str(ROOT)))
    url = f'http://127.0.0.1:{server.server_port}/'
    print(f'Кусурский сайт: {url}\nОстановка: Ctrl+C',flush=True)
    if args.open:
        import webbrowser
        webbrowser.open(url)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()
