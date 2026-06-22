import sys
import os
import math
import argparse

CLAUSE_PUNCT = '.!?…;。！？；'


def count_words(t):
    t = t.strip()
    return len(t.split()) if t else 0


def split_clauses(text):
    parts, buf = [], ''
    for ch in text:
        buf += ch
        if ch in CLAUSE_PUNCT:
            if buf.strip():
                parts.append(buf.strip())
            buf = ''
    if buf.strip():
        parts.append(buf.strip())
    return [p for p in parts if p]


def do_split(text, min_w=30, max_w=40, ovfl=4, by_clause=True):
    paras = [p.strip() for p in text.split('\n\n') if p.strip()]
    all_units = []
    for para in paras:
        all_units.extend(split_clauses(para) if by_clause else para.split())

    chunks, cur, cw = [], [], 0
    for u in all_units:
        uw = count_words(u)
        if cw == 0:
            cur.append(u); cw += uw
        elif cw < min_w:
            cur.append(u); cw += uw
            if cw >= max_w:
                chunks.append(' '.join(cur).strip()); cur = []; cw = 0
        else:
            if cw + uw <= max_w:
                cur.append(u); cw += uw
                if cw >= max_w:
                    chunks.append(' '.join(cur).strip()); cur = []; cw = 0
            elif cw + uw <= max_w + ovfl:
                cur.append(u); cw += uw
                chunks.append(' '.join(cur).strip()); cur = []; cw = 0
            else:
                chunks.append(' '.join(cur).strip()); cur = [u]; cw = uw

    if cur:
        joined = ' '.join(cur).strip()
        if cw < min_w and chunks:
            last = chunks[-1]
            if count_words(last) + cw <= max_w + ovfl:
                chunks[-1] = last + ' ' + joined
            else:
                chunks.append(joined)
        else:
            chunks.append(joined)

    return [c for c in chunks if c.strip()]


def fmt_time(ms):
    h = ms // 3600000
    m = (ms % 3600000) // 60000
    s = (ms % 60000) // 1000
    cs = ms % 1000
    return f'{h:02d}:{m:02d}:{s:02d},{cs:03d}'


def make_srt(lines, mpc=60, gap=150):
    ms_per_word = max(math.floor(mpc * 5.83), 50)
    floor_ms = max(math.floor(mpc * 13), 200)
    parts, t, idx = [], 0, 1
    for line in lines:
        if not line.strip():
            continue
        words = len(line.strip().split())
        dur = max(len(line) * mpc, words * ms_per_word, floor_ms)
        parts.append(f'{idx}\n{fmt_time(t)} --> {fmt_time(t + dur)}\n{line}')
        t += dur + gap
        idx += 1
    return '\n\n'.join(parts)


def convert(input_path, min_w=30, max_w=40, mpc=60, gap=150, by_clause=True, output_path=None, text_path=None):
    with open(input_path, 'r', encoding='utf-8') as f:
        text = f.read()

    lines = do_split(text, min_w, max_w, 4, by_clause)
    srt = make_srt(lines, mpc, gap)

    base = os.path.splitext(input_path)[0]
    if output_path is None:
        output_path = base + '.srt'
    if text_path is None:
        text_path = base + '-lines.txt'

    # Output 1: SRT with timestamps
    with open(output_path, 'w', encoding='utf-8') as f:
        f.write(srt)

    # Output 2: same chunked lines, NO timestamps / numbers — one chunk per line,
    # single linebreak between them (for TTS line-by-line voice splitting).
    # Mirrors srt-cleaner.html dual mode: out.text = lines.join('\n')
    clean_lines = [l for l in lines if l.strip()]
    with open(text_path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(clean_lines))

    print(f'Done: {len(clean_lines)} lines')
    print(f'  SRT  (timestamps): {output_path}')
    print(f'  Text (no stamps) : {text_path}')
    return output_path, text_path


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Convert plain script text to SRT (ports srt-cleaner.html logic)')
    parser.add_argument('input', help='Input .txt file')
    parser.add_argument('--output', '-o', help='Output .srt path (default: same name as input)')
    parser.add_argument('--text', '-t', help='Output no-timestamp .txt path (default: <input>-lines.txt)')
    parser.add_argument('--min-words', type=int, default=30, metavar='N')
    parser.add_argument('--max-words', type=int, default=40, metavar='N')
    parser.add_argument('--mpc', type=int, default=60, help='Milliseconds per character (default 60)')
    parser.add_argument('--gap', type=int, default=150, help='Gap between subtitles in ms (default 150)')
    parser.add_argument('--no-clause', action='store_true', help='Disable clause-boundary splitting')
    args = parser.parse_args()

    convert(
        args.input,
        min_w=args.min_words,
        max_w=args.max_words,
        mpc=args.mpc,
        gap=args.gap,
        by_clause=not args.no_clause,
        output_path=args.output,
        text_path=args.text,
    )
