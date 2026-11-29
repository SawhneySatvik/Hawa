import io
import json
import unittest
from email.message import Message
from unittest.mock import patch
from api import prioritize as model


class ModelContract(unittest.TestCase):
    def test_eligible_categories_and_exact_quotes(self):
        self.assertEqual(model.inputs({"question": " school pickup ", "allowed": [2, 0]}), ("school pickup", [2, 0]))
        for allowed in [[], [True], [-1], [0, 0], [3], [0, 1, 2, 2], "all"]:
            with self.assertRaises(ValueError):
                model.inputs({"question": "x", "allowed": allowed})
        for question in [None, " ", "a" * 281, 100]:
            with self.assertRaises(ValueError):
                model.inputs({"question": question})
        self.assertEqual(model.grounded("school pickup", "school pickup is fixed"), "school pickup")
        self.assertEqual(model.grounded("advice", "school pickup is fixed"), "")

    def request(self, data, *, origin=None, mime="application/json"):
        request = model.handler.__new__(model.handler)
        raw = json.dumps(data).encode()
        request.headers = Message()
        for key, val in {"Content-Length": str(len(raw)), "Content-Type": mime, "Host": "hawa.example"}.items():
            request.headers[key] = val
        if origin:
            request.headers["Origin"] = origin
        request.rfile = io.BytesIO(raw)
        result = []
        request.reply = lambda status, body: result.append((status, body))
        request.do_POST()
        return result[0]

    def test_endpoint_checks_inputs_before_loading_weights(self):
        for data, kwargs, status in [({}, {}, 400), ({"question": "x" * 5000}, {}, 413),
                                     ({"question": "x"}, {"origin": "https://example.net"}, 403),
                                     ({"question": "x"}, {"mime": "text/plain"}, 415)]:
            self.assertEqual(self.request(data, **kwargs)[0], status)

    def test_busy_instance_fails_quickly_and_releases_capacity_after_error(self):
        model.CAPACITY.acquire()
        try:
            self.assertEqual(self.request({"question": "pickup"})[0], 429)
        finally:
            model.CAPACITY.release()
        with patch.object(model, "infer", side_effect=RuntimeError):
            self.assertEqual(self.request({"question": "pickup"})[0], 503)
        with patch.object(model, "infer", return_value={"category": 0}) as infer:
            self.assertEqual(self.request({"question": "pickup", "allowed": [0]})[0], 200)
            infer.assert_called_once_with("pickup", [0])
