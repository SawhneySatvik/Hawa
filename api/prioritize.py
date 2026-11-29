"""Bounded text-to-text inference for the public Hawa assistant."""
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from hashlib import file_digest, sha256
from http.server import BaseHTTPRequestHandler
import json
from pathlib import Path
import re
import tempfile
import threading
from urllib.parse import urlsplit
from urllib.request import urlopen

BASE = "https://huggingface.co/Xenova/flan-t5-small/resolve/311454e83bc784267fd7eef5940ee854144abbec/"
FILES = {
    "onnx/encoder_model_quantized.onnx": "968ce399b8dcdfd4c36833db51e9f78f327f7272ee9e2777fc2b3c8693208e90",
    "onnx/decoder_model_quantized.onnx": "7f090cbd1281a9c896a070b424ceb18df45da6e78d16895a14c72387708db216",
    "tokenizer.json": "d7af4599a1914d04aaf44839418757f40ccca4c78033edeba369484978378335",
}
TOPICS = [
    ("driving, public transport and combining errands", "drive driving vehicle pickup groceries car errands bus train transit commute"),
    ("exercise, games and outdoor play", "exercise play sport cricket football outdoors outdoor run jog workout"),
    ("indoor cooking, smoke and cleaning", "kitchen cook cooking fry frying dust dusty dusting mop mopping sweep sweeping clean cleaner cleaning food dinner incense candle candles"),
]
# Warm processes accept a single inference at a time to bound CPU and RAM.
CAPACITY = threading.BoundedSemaphore(1)


def fetch_model(name):
    directory = Path(tempfile.gettempdir()) / "hawa-flan"
    directory.mkdir(exist_ok=True)
    target = directory / Path(name).name
    if target.is_file():
        with target.open("rb") as cached:
            if file_digest(cached, "sha256").hexdigest() == FILES[name]:
                return str(target)
    with tempfile.NamedTemporaryFile(dir=directory, delete=False) as output:
        temp = Path(output.name)
    try:
        digest = sha256()
        with urlopen(BASE + name, timeout=25) as response, temp.open("wb") as output:
            while chunk := response.read(1024 * 1024):
                digest.update(chunk)
                output.write(chunk)
        if digest.hexdigest() != FILES[name]:
            raise ValueError("Model digest mismatch")
        temp.replace(target)
        return str(target)
    finally:
        temp.unlink(missing_ok=True)


@lru_cache(maxsize=1)
def load():
    import onnxruntime as ort
    from tokenizers import Tokenizer

    with ThreadPoolExecutor(max_workers=3) as pool:
        encoder, decoder, vocabulary = pool.map(fetch_model, FILES)
    config = ort.SessionOptions()
    config.intra_op_num_threads = config.inter_op_num_threads = 1
    return (ort.InferenceSession(encoder, config, providers=["CPUExecutionProvider"]),
            ort.InferenceSession(decoder, config, providers=["CPUExecutionProvider"]),
            Tokenizer.from_file(vocabulary))


def inputs(body):
    if not isinstance(body, dict):
        raise ValueError()
    question = body.get("question")
    allowed = body.get("allowed", [0, 1, 2])
    if not isinstance(question, str) or not question.strip() or len(question) > 280:
        raise ValueError()
    if not isinstance(allowed, list) or not 1 <= len(allowed) <= 3:
        raise ValueError()
    if any(type(i) is not int or i not in range(3) for i in allowed) or len(set(allowed)) != len(allowed):
        raise ValueError()
    return question.strip(), allowed


def grounded(phrase, question):
    # A generated cue must occur in the original input, including its spelling.
    phrase = phrase.strip().strip('"').strip()
    return phrase if 2 <= len(phrase) <= 95 and phrase in question else ""


def infer(question, allowed):
    import numpy as np

    encoder, decoder, tokenizer = load()
    words = set(re.findall(r"[a-z]+", question.lower()))
    yes, no = [tokenizer.encode(w).ids[0] for w in ("yes", "no")]
    prompts = [f"Passage: {TOPICS[i][0]}.\nQuery: {question}\nDoes the passage address the query?" for i in allowed]
    prompts.append(f"Extract a short phrase from the text that describes the person's plan. Text: {question}")
    encoded = [tokenizer.encode(p).ids for p in prompts]
    width = max(map(len, encoded))
    ids = np.array([row + [0] * (width - len(row)) for row in encoded], dtype=np.int64)
    mask = (ids != 0).astype(np.int64)
    states, = encoder.run(["last_hidden_state"], {"input_ids": ids, "attention_mask": mask})
    logits, = decoder.run(["logits"], {"input_ids": np.zeros((len(prompts), 1), dtype=np.int64),
                          "encoder_attention_mask": mask, "encoder_hidden_states": states})
    scores = [float(logits[row, 0, yes] - logits[row, 0, no]) +
              1.5 * min(2, len(words.intersection(TOPICS[i][1].split()))) for row, i in enumerate(allowed)]
    # The final row is an extractive text-generation prompt. Stop at EOS or 14 tokens.
    generated = []
    token = int(np.argmax(logits[-1, 0]))
    for step in range(14):
        if token in (0, 1):
            break
        generated.append(token)
        if step == 13:
            break
        next_logits, = decoder.run(["logits"], {"input_ids": np.array([[0] + generated], dtype=np.int64),
                                   "encoder_attention_mask": mask[-1:], "encoder_hidden_states": states[-1:]})
        token = int(np.argmax(next_logits[0, -1]))
    return {"category": allowed[int(np.argmax(scores))], "cue": grounded(tokenizer.decode(generated), question),
            "provider": "Google FLAN-T5"}


class handler(BaseHTTPRequestHandler):
    def reply(self, status, data):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        try:
            origin = self.headers.get("Origin")
            if origin and urlsplit(origin).netloc != self.headers.get("Host"):
                return self.reply(403, {"error": "Origin mismatch"})
            if self.headers.get_content_type() != "application/json":
                return self.reply(415, {"error": "Use application/json"})
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 4096:
                return self.reply(413, {"error": "Invalid request size"})
            question, allowed = inputs(json.loads(self.rfile.read(size)))
        except (ValueError, TypeError, OverflowError):
            return self.reply(400, {"error": "Invalid question"})
        if not CAPACITY.acquire(blocking=False):
            return self.reply(429, {"error": "Model busy, try again shortly"})
        try:
            result = infer(question, allowed)
            return self.reply(200, result)
        except Exception as error:
            print("Inference unavailable:", type(error).__name__, flush=True)
            return self.reply(503, {"error": "AI temporarily unavailable"})
        finally:
            CAPACITY.release()
