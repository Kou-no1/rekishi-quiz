"""Build the offline reading index: python -m pip install Janome==0.5.0, then run this file."""
import argparse
import json
import re
import subprocess
from collections import Counter, defaultdict
from pathlib import Path
from functools import lru_cache

from janome.tokenizer import Tokenizer

ROOT = Path(__file__).resolve().parents[1]
HAN = r"\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\U00020000-\U0002fa1f々〆"
HAS_HAN = re.compile("[" + HAN + "]").search
RUN = re.compile("(?:[0-9０-９]+(?:[,，][0-9０-９]{3})+|[0-9０-９ぁ-ゖァ-ヺー" + HAN + "])+")
HIRA = str.maketrans({c: c - 0x60 for c in range(0x30a1, 0x30f7)})
T = Tokenizer()
OVERRIDES = {}
WORDS = defaultdict(Counter)
MISSING = set()


def authored_quantities(runs):
    """Use the same date/counter rules in the authoring compiler and browser."""
    code = """
import {readFileSync} from 'node:fs';
import {quantityAt} from './js/reading-numbers.js';
const result={};
for(const text of JSON.parse(readFileSync(0,'utf8'))) {
  for(let pos=0;pos<text.length;pos++) {
    if(!/[0-9０-９]/u.test(text[pos]))continue;
    const quantity=quantityAt(text.slice(pos));
    if(quantity){result[quantity.text]=quantity.reading;pos+=quantity.text.length-1}
  }
}
console.log(JSON.stringify(result));
"""
    result=subprocess.run(["node","--input-type=module","-e",code],cwd=ROOT,check=True,
                          input=json.dumps(runs),encoding="utf-8",capture_output=True)
    return json.loads(result.stdout)


def string_values(obj):
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, list):
        for value in obj: yield from string_values(value)
    elif isinstance(obj, dict):
        for value in obj.values(): yield from string_values(value)


def corpus():
    texts = []
    for file in sorted((ROOT / "data").glob("*.json")):
        texts.extend(string_values(json.loads(file.read_text(encoding="utf-8-sig"))))
    files = [ROOT/"index.html",ROOT/"manifest.webmanifest",*(ROOT/"js").glob("*.js"),*(ROOT/"assets/tools").glob("*.svg"),*(ROOT/"assets/tools").glob("*.vtt")]
    for file in files:
        if file.name not in ("reading-data.js", "reading.js", "reading-numbers.js"):
            texts.append(file.read_text(encoding="utf-8-sig"))
    return sorted({m.group() for txt in texts for m in RUN.finditer(txt) if HAS_HAN(m.group())})


def add_part(parts, text, reading=None):
    if not text: return
    if reading:
        parts.append((text, reading))
    elif parts and len(parts[-1]) == 1:
        parts[-1]=(parts[-1][0]+text,)
    else:
        parts.append((text,))


def split_word(parts, text, reading):
    """Preserve kana endings and internal okurigana; 熟字訓 stay grouped."""
    if not HAS_HAN(text):
        add_part(parts,text)
        return
    if not reading:
        MISSING.add(text)
        add_part(parts,text)
        return
    # Assign digits and their counter together, e.g. 1人 → ひとり.
    if "," in text or "，" in text:
        add_part(parts,text,reading)
        return
    groups = re.findall("[" + HAN + "0-9０-９]+|[^" + HAN + "0-9０-９]+",text)
    normalized = [g.translate(HIRA) for g in groups]
    anchor = re.fullmatch("".join("(.+?)" if HAS_HAN(g) or g.isnumeric() else re.escape(n) for g,n in zip(groups,normalized)),reading)
    if not anchor:
        add_part(parts,text,reading)
        return
    values=iter(anchor.groups())
    for g in groups:
        add_part(parts,g,next(values) if HAS_HAN(g) or g.isnumeric() else None)


@lru_cache(maxsize=None)
def tokenize(text):
    return tuple((t.surface,t.reading.translate(HIRA) if t.reading!="*" else None) for t in T.tokenize(text))


def run_parts(text, override_pattern):
    parts=[]
    def natural(s):
        for token, reading in tokenize(s):
            if token in OVERRIDES: reading=OVERRIDES[token]
            if HAS_HAN(token) and reading: WORDS[token][reading] += 1
            split_word(parts,token,reading)
    pos=0
    for hit in override_pattern.finditer(text):
        natural(text[pos:hit.start()]);word=hit.group()
        reading=OVERRIDES[word]
        WORDS[word][reading]+=1;split_word(parts,word,reading);pos=hit.end()
    natural(text[pos:]);return parts


def dictionary_parts(text, dictionary):
    parts=[];pos=0
    while pos<len(text):
        term=next((w for w in dictionary.get(text[pos],[]) if text.startswith(w[0],pos)),None)
        if term:
            split_word(parts,*term);pos+=len(term[0])
        else:
            add_part(parts,text[pos]);pos+=1
    return parts


def main():
    parser=argparse.ArgumentParser();parser.add_argument("--check",action="store_true");args=parser.parse_args()
    for line in (ROOT/"scripts/reading-overrides.tsv").read_text(encoding="utf-8-sig").splitlines():
        if line and not line.startswith("#"):
            surface, reading=line.split("\t")
            OVERRIDES[surface]=reading
    runs=corpus()
    for word,reading in authored_quantities(runs).items(): OVERRIDES.setdefault(word,reading)
    # Single-glyph exceptions only apply to token boundaries, never inside longer words.
    options=sorted((w for w in OVERRIDES if len(w)>1),key=lambda w:(-len(w),w))
    pattern=re.compile("|".join(map(re.escape,options)))
    readings={run:run_parts(run,pattern) for run in runs}
    if MISSING: raise ValueError("Add readings for: "+", ".join(sorted(MISSING)))
    for surface,reading in OVERRIDES.items(): WORDS[surface][reading] += 10**6
    # Index readings for isolated characters, detached labels and dynamic numeric quantities.
    for char in sorted({g for run in readings for g in run if HAS_HAN(g)}):
        if char not in WORDS:
            vals=tokenize(char)
            if len(vals)==1 and vals[0][1]: WORDS[char][vals[0][1]]=1
    terms={w:freq.most_common(1)[0][0] for w,freq in sorted(WORDS.items())}
    by_first=defaultdict(list)
    for w in sorted(terms,key=lambda w:(-len(w),w)): by_first[w[0]].append((w,terms[w]))
    exceptions={run:parts for run,parts in readings.items() if dictionary_parts(run,by_first)!=parts}
    content="// Generated by scripts/build-readings.py. Edit scripts/reading-overrides.tsv.\n"
    content+="export const terms="+json.dumps(terms,ensure_ascii=False,separators=(",",":"))+";\n"
    content+="export const phrases="+json.dumps(exceptions,ensure_ascii=False,separators=(",",":"))+";\n"
    dest=ROOT/"js/reading-data.js"
    if args.check:
        if not dest.exists() or dest.read_text(encoding="utf-8")!=content: raise SystemExit("Reading index is out of date.")
    else: dest.write_text(content,encoding="utf-8",newline="\n")
    print(f"{len(readings)} source spans, {len(terms)} terms, {len(exceptions)} contextual readings")


if __name__=="__main__": main()
