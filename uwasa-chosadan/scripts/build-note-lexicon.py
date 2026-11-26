"""Build the offline learner-note lexicon from Janome 0.5.0's bundled IPADIC."""
from collections import defaultdict
from importlib.metadata import distribution
from pathlib import Path
import re

from janome.sysdic import entries


ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "assets" / "vendor"
KANA = re.compile(r"[ぁ-ゖァ-ヺー]+$")
WORD = re.compile(r"[一-龯々ぁ-ゖァ-ヺー]+")
HAN = re.compile(r"[一-龯]")
HIRA = str.maketrans({c: c - 96 for c in range(0x30A1, 0x30F7)})


def build():
    select = {}
    for surface, _, _, cost, pos, _, _, _, reading, _ in entries().values():
        if ("固有名詞" in pos or not WORD.fullmatch(surface) or not HAN.search(surface)
                or not re.fullmatch(r"[ァ-ヶー]+", reading)):
            continue
        # Prefer standalone words over bound suffixes in isolated user-written words.
        key = (int("接尾" in pos or "接頭" in pos), cost, reading)
        if surface not in select or key < select[surface][0]:
            select[surface] = (key, reading.translate(HIRA))

    # Inflected forms often share both a written stem and its reading. Store the
    # attested endings together and reconstruct only forms present in the source.
    groups = defaultdict(list)
    for surface, (_, reading) in sorted(select.items()):
        tail = KANA.search(surface)
        if tail and reading.endswith(tail.group().translate(HIRA)):
            suffix = tail.group()
            groups[(surface[:-len(suffix)], reading[:-len(suffix)])].append(suffix)
        else:
            groups[(surface, reading)].append("")
    rows = ["\t".join((surface, reading, ",".join(suffixes))).rstrip("\t")
            for (surface, reading), suffixes in sorted(groups.items())]
    body = ("// Derived from mecab-ipadic via Janome 0.5.0. See NOTICE-janome-ipadic.txt.\n"
            "export const rows = `" + "\n".join(rows) + "`;\n")
    (DEST / "note-lexicon.mjs").write_text(body, encoding="utf-8", newline="\n")
    dist = distribution("Janome")
    for name, target in [("NOTICE.txt", "NOTICE-janome-ipadic.txt"), ("LICENSE.txt", "LICENSE-Janome.txt")]:
        text = dist.read_text(name)
        if not text:
            raise ValueError("Missing Janome attribution file: " + name)
        (DEST / target).write_text(text, encoding="utf-8", newline="\n")
    print(f"{len(select)} forms, {len(rows)} groups, {len(body.encode('utf-8'))} bytes")


if __name__ == "__main__":
    build()
