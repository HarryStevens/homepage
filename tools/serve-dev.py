"""Serve the development build and request one browser tab at startup."""

import os
import sys
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread


def open_tab(url):
    if not webbrowser.open_new_tab(url):
        print(f"Could not open a browser. Visit {url}", flush=True)


handler = partial(SimpleHTTPRequestHandler, directory="dist")
port = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
with ThreadingHTTPServer(("", port), handler) as server:
    url = f"http://localhost:{server.server_port}/"
    print(f"Serving {url}", flush=True)
    # Some browser launchers wait until the browser closes.
    if os.environ.get("BROWSER") != "none":
        Thread(target=open_tab, args=(url,), daemon=True).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
