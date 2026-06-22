---
name: english-tts-normalization
description: Normalize American-English prose into clean, read-ready text for a text-to-speech engine — spell out numbers, expand abbreviations, and remove anything a TTS voice would mispronounce, while preserving wording and meaning exactly. Use before sending narration to TTS, or when a pipeline asks to "TTS-normalize" / "make this read-ready" / "expand numbers and abbreviations".
---

# English TTS Normalization

Convert written prose into the exact words a narrator should *say*, so a TTS engine never has to guess. **Preserve the author's wording and meaning** — you are normalizing surface forms, not rewriting. Do not add, cut, summarize, or reorder sentences.

## Rules

**Numbers → words**
- Cardinals: `27` → `twenty-seven`; `1,482` → `one thousand four hundred eighty-two`.
- Years spoken naturally: `1867` → `eighteen sixty-seven`; `1900` → `nineteen hundred`.
- Ordinals: `3rd` → `third`; `21st` → `twenty-first`.
- Money: `$5` → `five dollars`; `$3.50` → `three dollars and fifty cents`; `25¢` → `twenty-five cents`.
- Time: `7:30` → `seven thirty`; `7:00` → `seven o'clock`; `12:00 p.m.` → `noon` when context fits.
- Fractions: `1/2` → `one half`; `2 1/2` → `two and a half`.
- Phone/ID strings: read digit by digit.

**Abbreviations & symbols → words**
- Titles: `Mr.` → `Mister`, `Mrs.` → `Missus`, `Dr.` → `Doctor`, `St.` → `Saint` or `Street` per context, `Capt.` → `Captain`.
- Units & measures: `5 ft` → `five feet`, `3 mi` → `three miles`, `10°F` → `ten degrees`.
- Symbols: `&` → `and`, `%` → `percent`, `#` → `number`, `@` → `at`.
- Latin shorthand: `etc.` → `and so on`, `e.g.` → `for example`, `i.e.` → `that is`, `vs.` → `versus`.
- Acronyms: read as letters (`U.S.` → `U S`) unless commonly spoken as a word.

**Punctuation & formatting cleanup**
- Keep sentence-ending punctuation (`.`, `?`, `!`) and commas — they pace the voice.
- Convert ellipses `…` to `...`; convert em dashes to a comma or `—` the engine handles; remove stray symbols, asterisks, brackets, and any markdown.
- Spell out a leading symbol rather than dropping it.
- Collapse multiple spaces; one space after punctuation.

**Do NOT**
- Do NOT change vocabulary, tense, dialect, or sentence structure.
- Do NOT add narrator notes, headers, labels, or stage directions.
- Do NOT translate or modernize period diction.
- Do NOT alter proper nouns or invented names.

## Output

Return **only the normalized plain text** — the full passage, same paragraphs, nothing else (no preamble, no explanation). If the caller asked you to save it, write exactly that plain text to the given path.
