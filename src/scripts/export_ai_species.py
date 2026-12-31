"""Refresh the website's supported species list after replacing the AI index.

Run from the repository root:
ai-recognition/.venv/bin/python src/scripts/export_ai_species.py
Run this after replacing ai-recognition/species-centroids.npz.
"""

import json
from pathlib import Path

import numpy as np

root = Path(__file__).resolve().parents[2]
with np.load(root / 'ai-recognition/species-centroids.npz', allow_pickle=False) as index:
    names = sorted(index['species'].tolist())
if not names or len(names) != len(set(names)):
    raise ValueError('Expected a nonempty index of unique species names')
(root / 'src/lib/ai_species.json').write_text(
    json.dumps(names, ensure_ascii=False, indent=2) + '\n', encoding='utf-8',
)
print(f'Exported {len(names)} supported species')
