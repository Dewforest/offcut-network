"""Serve the public folder on loopback, with public artifacts available to peers."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 48124
    handler = partial(Handler, directory=str(Path(__file__).resolve().parent / 'site'))
    ThreadingHTTPServer(('127.0.0.1', port), handler).serve_forever()
