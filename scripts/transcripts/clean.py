"""Turn mlx-whisper JSON output into readable Markdown transcripts.

usage: python3 -I clean.py WHISPER_JSON_DIR EVENTS_DIR DEST_DIR [slug ...]

Paragraphs are split at pauses and sentence ends, filler words are removed,
and Whisper's repetition loops and silence hallucinations are dropped.
"""
import json
import re
import sys
from pathlib import Path

FILLER = re.compile(r"(?i)(?<![\w'])(?:um+|uh+|uhm+|erm+|mm+|hmm+)(?![\w'])[,.]?\s*")
HALLUCINATIONS = {
    "thank you.", "thanks for watching!", "thank you for watching.", "thanks for watching.",
    "you", "bye.", "subtitles by the amara.org community",
}
PAUSE = 1.2        # seconds of silence that may start a new paragraph
MIN_WORDS = 70     # do not split before this many words
MAX_WORDS = 170    # force a split at the next sentence end after this many


def tidy(text: str) -> str:
    text = re.sub(r"(?i)[\[(](?:music|applause|laughter|laughs|inaudible|silence)[^\])]*[\])]", "", text)
    text = re.sub(r"(?i)^(?:music playing\.?|music\.|applause\.?)\s+", "", text)
    text = FILLER.sub("", text)
    text = re.sub(r"\s+([,.?!])", r"\1", text)
    text = re.sub(r"([,.?!])\1+", r"\1", text)
    text = re.sub(r",\s*([.?!])", r"\1", text)
    text = re.sub(r"\s{2,}", " ", text).strip()
    text = re.sub(r"^[,.\s]+", "", text)
    # Capitalize the first letter of each sentence (fillers can leave lowercase starts).
    text = re.sub(r"(^|[.?!]\s+)([a-z])", lambda m: m.group(1) + m.group(2).upper(), text)
    return text


def segments(data):
    prev = None
    repeats = 0
    for seg in data["segments"]:
        t = seg["text"].strip()
        if not t:
            continue
        if seg.get("no_speech_prob", 0) > 0.6 and seg.get("avg_logprob", 0) < -1:
            continue
        if t.lower() in HALLUCINATIONS and seg["end"] - seg["start"] > 4:
            continue
        if t == prev:
            repeats += 1
            if repeats >= 1:
                continue
        else:
            repeats = 0
        prev = t
        yield seg["start"], seg["end"], t


def paragraphs(data):
    paras, cur, words, last_end = [], [], 0, None
    for start, end, text in segments(data):
        gap = start - last_end if last_end is not None else 0
        ends_sentence = bool(cur) and cur[-1].rstrip().endswith((".", "?", "!"))
        if cur and ends_sentence and ((gap >= PAUSE and words >= MIN_WORDS) or words >= MAX_WORDS):
            paras.append(" ".join(cur))
            cur, words = [], 0
        cur.append(text)
        words += len(text.split())
        last_end = end
    if cur:
        paras.append(" ".join(cur))
    out = []
    for p in paras:
        p = tidy(p)
        if len(p.split()) >= 2 or (p and out == []):
            out.append(p)
    return out


def collapse_loops(text: str) -> str:
    # Whisper sometimes repeats a short phrase many times; keep two copies at most.
    return re.sub(r"((?:\b[\w']+\b[ ,]*){1,6}?)(?:\1){2,}", r"\1\1", text)


def main():
    out_dir, events_dir, dest = (Path(a) for a in sys.argv[1:4])
    only = set(sys.argv[4:])
    dest.mkdir(parents=True, exist_ok=True)
    for js in sorted(out_dir.glob("*.json")):
        slug = js.stem
        if only and slug not in only:
            continue
        if (dest / f"{slug}.md").exists():
            print("keep existing", slug)  # never overwrite a transcript that may have been edited by hand
            continue
        if not (events_dir / f"{slug}.md").exists():
            print("no event for", slug)
            continue
        paras = [collapse_loops(p) for p in paragraphs(json.loads(js.read_text()))]
        words = sum(len(p.split()) for p in paras)
        if words < 200:
            print(f"SKIP {slug}: only {words} words")
            continue
        body = "\n\n".join(paras)
        (dest / f"{slug}.md").write_text(f'---\nevent: "{slug}"\nsource: "whisper"\n---\n\n{body}\n')
        print(f"{slug}: {words} words, {len(paras)} paragraphs")


if __name__ == "__main__":
    main()
