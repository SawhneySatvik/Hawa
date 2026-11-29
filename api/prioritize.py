"""Run Google's generative FLAN-T5 model when the hosted gateway is unavailable."""
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from hashlib import sha256
from http.server import BaseHTTPRequestHandler
import json
import os
import re
from pathlib import Path
import tempfile
import threading
from urllib.request import urlopen

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

BASE = 'https://huggingface.co/Xenova/flan-t5-small/resolve/311454e83bc784267fd7eef5940ee854144abbec/'
FILES = {
    'onnx/encoder_model_quantized.onnx': '968ce399b8dcdfd4c36833db51e9f78f327f7272ee9e2777fc2b3c8693208e90',
    'onnx/decoder_model_quantized.onnx': '7f090cbd1281a9c896a070b424ceb18df45da6e78d16895a14c72387708db216',
    'tokenizer.json': 'd7af4599a1914d04aaf44839418757f40ccca4c78033edeba369484978378335',
}
LOCK = threading.Lock()

def fetch_model(name):
    directory = Path(tempfile.gettempdir()) / 'hawa-flan'
    directory.mkdir(exist_ok=True)
    target = directory / Path(name).name
    if target.is_file() and sha256(target.read_bytes()).hexdigest() == FILES[name]:
        return str(target)
    with urlopen(BASE + name, timeout=30) as response, tempfile.NamedTemporaryFile(dir=directory, delete=False) as output:
        digest = sha256()
        while chunk := response.read(1024 * 1024):
            digest.update(chunk)
            output.write(chunk)
    if digest.hexdigest() != FILES[name]:
        os.unlink(output.name)
        raise ValueError('Model digest mismatch')
    os.replace(output.name, target)
    return str(target)

@lru_cache(maxsize=1)
def load():
    with ThreadPoolExecutor(max_workers=3) as pool:
        encoder, decoder, vocabulary = pool.map(fetch_model, FILES)
    config = ort.SessionOptions()
    config.intra_op_num_threads = 1
    config.inter_op_num_threads = 1
    return (ort.InferenceSession(encoder, config, providers=['CPUExecutionProvider']),
            ort.InferenceSession(decoder, config, providers=['CPUExecutionProvider']),
            Tokenizer.from_file(vocabulary))

def infer(question):
    with LOCK:
        encoder, decoder, tokenizer = load()
    topics = [
        ('driving, public transport and combining errands', 'drive driving vehicle pickup groceries car errands bus train transit commute'),
        ('exercise, games and outdoor play', 'exercise play sport cricket football outdoors outdoor run jog workout'),
        ('indoor cooking and cleaning', 'kitchen cook cooking fry frying dust mop sweep cleaning food dinner'),
    ]
    words = set(re.findall(r'[a-z]+', question.lower()))
    yes, no = [tokenizer.encode(word).ids[0] for word in ('yes', 'no')]
    scores = []
    for topic, keywords in topics:
        prompt = f'Passage: {topic}.\nQuery: {question}\nDoes the passage address the query?'
        ids = np.array([tokenizer.encode(prompt).ids], dtype=np.int64)
        mask = np.ones_like(ids)
        states, = encoder.run(['last_hidden_state'], {'input_ids': ids, 'attention_mask': mask})
        logits, = decoder.run(['logits'], {'input_ids': np.array([[0]], dtype=np.int64),
                             'encoder_attention_mask': mask, 'encoder_hidden_states': states})
        # Combine the decoder's relative yes/no likelihood with exact topic cues.
        scores.append(float(logits[0, 0, yes] - logits[0, 0, no]) +
                      1.5 * min(2, len(words.intersection(keywords.split()))))
    return int(np.argmax(scores))

class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        try:
            size = int(self.headers.get('Content-Length', 0))
            if not 0 < size <= 4096:
                raise ValueError()
            question = json.loads(self.rfile.read(size)).get('question')
            if not isinstance(question, str) or not 1 <= len(question.strip()) <= 280:
                raise ValueError()
        except (ValueError, AttributeError):
            self.send_error(400)
            return
        try:
            body = json.dumps({'category': infer(question), 'provider': 'Google FLAN-T5'}).encode()
        except Exception as error:
            print('Hosted inference unavailable:', type(error).__name__, flush=True)
            self.send_error(503)
            return
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)
