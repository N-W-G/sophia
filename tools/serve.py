"""Testserver für _site: python tools/serve.py [port]. Wie http.server, verkraftet aber viele Anfragen gleichzeitig."""
import functools
import http.server
import sys
from pathlib import Path


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256


class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


Server(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 8770),
       functools.partial(Still, directory=str(Path(__file__).resolve().parent.parent / "_site"))).serve_forever()
