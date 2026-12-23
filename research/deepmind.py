"""
Makes school math questions, with answers, using DeepMind's mathematics_dataset.
reader-check.ts uses them to see whether our reader ever takes a question for
something it isn't.

    pip install mathematics-dataset==1.0.1
    python research/deepmind.py questions.jsonl

The package is from 2019. The lines marked "2019" let it run on a newer Python,
and the few kinds of question that still fail are skipped.
"""
import importlib
import json
import random
import re
import sys

import numpy as np
from sympy.core.random import seed as seed_sympy

np.object = object  # 2019
here, moved = (importlib.import_module("sympy.solvers.diophantine" + x) for x in ("", ".diophantine"))
here.base_solution_linear = moved.base_solution_linear  # 2019
whole = random.randint
random.randint = lambda a, b: whole(int(a), int(b))  # 2019

from mathematics_dataset.modules import modules  # noqa: E402

PER_KIND = 500
LEVELS = [lambda r: (r[0], r[0] + (r[1] - r[0]) / 3), lambda r: r]  # the easiest third, then everything

for seed in (random.seed, np.random.seed, seed_sympy):
    seed(2026)

with open(sys.argv[1], "w", encoding="utf-8") as out:
    for level in LEVELS:
        for topic, kinds in modules.train(level).items():
            if topic in ("calculus", "probability"):
                continue
            for kind, make in kinds.items():
                for _ in range(PER_KIND // len(LEVELS)):
                    try:
                        made = make()
                    except Exception:
                        continue
                    q, a = str(made.question), str(made.answer)
                    # A teacher writes 13y and x², not 13*y and x**2.
                    q = re.sub(r"(\d)\*([a-z])\b", r"\1\2", q.replace("**", "^"))
                    # For multiple choice, the answer is a letter. Put what it stands for instead.
                    choice = re.search(rf"\({a}\) (\S+)", q) if re.fullmatch("[a-h]", a) else None
                    if len(q) <= 160:
                        out.write(json.dumps({"kind": f"{topic}, {kind}", "q": q, "a": choice[1] if choice else a}) + "\n")
