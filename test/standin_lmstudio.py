"""Stand-in for LM Studio's local server (OpenAI-compatible API on port 1234).

lmstudio.ai and huggingface.co are blocked from this test machine, so no real
model can be downloaded. This server answers the same endpoints LM Studio
exposes (/v1/models, /v1/chat/completions, streaming and non-streaming) with a
deterministic reply that quotes the user's last message, so the round trip
from the glasses to the "model" and back can be checked end to end.
"""
import json, time, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MODEL_ID = "standin-qwen2.5-0.5b-instruct"
LOG = []


def answer(messages):
    last = next((m.get("content", "") for m in reversed(messages) if m.get("role") == "user"), "")
    if isinstance(last, list):
        last = " ".join(p.get("text", "") for p in last if isinstance(p, dict))
    return f"Local model heard: \"{last.strip()}\". Reply from {MODEL_ID}."


class H(BaseHTTPRequestHandler):
    def _json(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Allow-Methods", "GET,POST,OPTIONS")
        self.end_headers()

    def do_GET(self):
        if self.path.rstrip("/") == "/v1/models":
            return self._json(200, {"object": "list", "data": [{"id": MODEL_ID, "object": "model", "owned_by": "organization_owner"}]})
        self._json(404, {"error": "not found"})

    def do_POST(self):
        if self.path.rstrip("/") != "/v1/chat/completions":
            return self._json(404, {"error": "not found"})
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        text = answer(body.get("messages", []))
        LOG.append({"t": time.time(), "model": body.get("model"), "messages": body.get("messages")})
        print("REQ", json.dumps(body)[:300], flush=True)
        cid, now = f"chatcmpl-{int(time.time()*1000)}", int(time.time())
        if body.get("stream"):
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            for w in text.split(" "):
                chunk = {"id": cid, "object": "chat.completion.chunk", "created": now, "model": MODEL_ID,
                         "choices": [{"index": 0, "delta": {"content": w + " "}, "finish_reason": None}]}
                self.wfile.write(f"data: {json.dumps(chunk)}\n\n".encode()); self.wfile.flush()
            end = {"id": cid, "object": "chat.completion.chunk", "created": now, "model": MODEL_ID,
                   "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}]}
            self.wfile.write(f"data: {json.dumps(end)}\n\ndata: [DONE]\n\n".encode())
            return
        self._json(200, {"id": cid, "object": "chat.completion", "created": now, "model": MODEL_ID,
                         "choices": [{"index": 0, "message": {"role": "assistant", "content": text}, "finish_reason": "stop"}],
                         "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0}})


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 1234
    ThreadingHTTPServer(("0.0.0.0", port), H).serve_forever()
