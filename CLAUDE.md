# Frontier Script Pipeline — project instructions

This project generates original 1860s American-frontier "quiet redemption" YouTube scripts and their
production assets (SRT, TTS lines, image prompts) via a Workflow.

## ⚙️ One-time setup — set the project path

Set this to the **absolute path of this repo on your machine** (the folder containing
`write-scripts.workflow.js`). This is the only value you must edit.

```
PROJECT ROOT = C:\path\to\frontier-script-pipeline
```

Examples: `C:\Users\You\frontier-script-pipeline` (Windows) · `/Users/you/frontier-script-pipeline` (macOS).

## 🚀 Trigger: "write N scripts"

When the user says **"write N scripts"** (e.g. "write 5 scripts"), run the Workflow:

1. Make a timestamp string `STAMP` (e.g. `20260622-1430`) — the workflow cannot generate time itself.
2. Pre-create the output folder `"<PROJECT ROOT>\Output\Batch-<STAMP>"` (the workflow does not create the batch root).
3. Launch the workflow with the **Workflow** tool:
   - `scriptPath`: `"<PROJECT ROOT>\write-scripts.workflow.js"`
   - `args`: `{ "count": N, "stamp": "<STAMP>", "projectDir": "<PROJECT ROOT>", "outDir": "<PROJECT ROOT>\\Output\\Batch-<STAMP>" }`
   - Pass `"resume": true` in args to skip stages whose output already verifies on disk.

The workflow handles everything else: angles → write → independent compliance review → policy → fix →
TTS-normalize → SRT + `script-for-TTS.txt` → image prompts → QC report. Every stage is verified on disk
before the next runs.

## Output layout

`Output\Batch-<STAMP>\` with **one folder per story** (`NN-<title-slug>\`), each containing
`script-N.txt`, `script-N-narration.txt`, `script-N.srt`, `script-for-TTS.txt`, and
`script-N-image-prompts.txt`. `QC-REPORT.txt` sits at the batch root.

## Requirements

- **Python 3** on PATH (the Convert stage runs `python srt_converter.py`). See `SETUP.md`.
- A Claude Code build with the **Workflow** tool and access to **Opus** (the writing stages use it).
- The three bundled skills under `.claude/skills/` (auto-discovered when you open this repo): do not delete them.

## Retargeting to a different niche/channel

This ships configured for an 1860s American-frontier "quiet redemption" channel. To point it at a
different channel, edit **two things only**:

1. The **`NICHE` config block** near the top of `write-scripts.workflow.js` — one object holding the
   genre, era, recurring lead's locked appearance, story "soul", and the image closing line. Every
   prompt in the workflow reads from it, so nothing else hardcodes the niche.
2. **`Master Prompt.txt`** — replace with your own channel bible (the variation banks, voice, safety,
   packaging engine).

The `srt-to-image-prompts` skill is already niche-agnostic and needs no changes.

## Ground rules

- Scripts are **100% original** (MODE A). Anything dropped in `Reference Script/` is inspiration for
  emotional rhythm **only** — never copy names, lines, or specific details from it.
- `Master Prompt.txt` is the niche bible (locked heroine, soul, safety, packaging engine). Keep it.
