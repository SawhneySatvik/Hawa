"""Run the real hosted inference code against the shared scenario fixtures."""
from pathlib import Path
import json
import sys
import time

from api.prioritize import infer


def main():
    cases = json.loads((Path(__file__).resolve().parents[1] / "tests/fixtures/scenarios.json").read_text())
    passed = 0
    for case in cases:
        started = time.monotonic()
        result = infer(case["question"], case["eligibleGroups"])
        matched = result["category"] == case["expectedGroup"] and result["cue"] in case["question"]
        passed += matched
        print(json.dumps({"scenario": case["name"], "expected": case["expectedGroup"],
                          "actual": result["category"], "matched": matched,
                          "ms": round((time.monotonic() - started) * 1000)}), flush=True)
    print(f"{passed}/{len(cases)} authored scenarios matched their intended topic.")
    return int(passed != len(cases))


if __name__ == "__main__":
    sys.exit(main())
