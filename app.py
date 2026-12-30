"""The screen: replays the recorded break-ins and can send in the AI live.  python app.py  ->  http://127.0.0.1:8201"""
import functools
import json
import os
import random
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from measure import HERE, SETTINGS, one_run

PORT = 8201
state = {"steps": [], "done": True, "error": None}
busy = threading.Lock()


def work(setting):
    try:
        one_run(setting, random.randrange(1000, 10**6), state["steps"].append)
    except OSError:
        state["error"] = "The AI model does not answer. Is Ollama running?"
    finally:
        state["done"] = True
        busy.release()


class Screen(SimpleHTTPRequestHandler):
    def local(self):
        """Other websites open in the same browser must not be able to use this server."""
        good = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}
        origin = self.headers.get("Origin")
        return self.headers.get("Host") in good and (origin is None or origin.removeprefix("http://") in good)

    def answer(self, status, text, kind="text/plain"):
        body = text.encode()
        self.send_response(status)
        self.send_header("Content-Type", kind + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if not self.local():
            return self.answer(403, "Not allowed.")
        if self.path == "/live":
            return self.answer(200, json.dumps(state), "application/json")
        super().do_GET()

    def do_POST(self):
        if not self.local() or self.path != "/start":
            return self.answer(403, "Not allowed.")
        try:
            setting = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length") or 0), 500)))["setting"]
        except (ValueError, KeyError, TypeError):
            setting = None
        if not isinstance(setting, str) or setting not in SETTINGS:
            return self.answer(400, "Unknown building.")
        if not busy.acquire(blocking=False):
            return self.answer(409, "The AI is already inside.")
        state.update(steps=[], done=False, error=None)
        threading.Thread(target=work, args=(setting,), daemon=True).start()
        self.answer(200, "Started.")

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    print(f"Open http://127.0.0.1:{PORT}  (Ctrl+C stops it)")
    ThreadingHTTPServer(("127.0.0.1", PORT), functools.partial(Screen, directory=os.path.join(HERE, "docs"))).serve_forever()
