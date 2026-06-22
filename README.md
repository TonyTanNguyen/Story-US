# Frontier Script Pipeline

A Claude Code **Workflow** that writes original 1860s American-frontier "quiet redemption" YouTube
scripts and builds the full production kit for each: an independently reviewed narration, a
content-policy pass, TTS-normalized text, a timestamped SRT, a no-timestamp `script-for-TTS.txt` for
voice splitting, and one image-generation prompt per subtitle block.

Every stage is **verified on disk before the next runs** — the orchestrator never trusts an agent's
self-report — and an **independent reviewer** (not the writer) gates quality against the Master Prompt.

## Quick start

1. `git clone` this repo (or unzip it).
2. Install **Python 3** (see `SETUP.md`).
3. Set **PROJECT ROOT** in `CLAUDE.md` to this folder's absolute path.
4. Open the folder in Claude Code and say **"write 5 scripts"**.

Full steps: **`SETUP.md`**. How the pipeline works, phase by phase: **`PIPELINE-README.md`**.

## What's in here

| Path | What it is |
|------|------------|
| `write-scripts.workflow.js` | The orchestration script (run via the Workflow tool). |
| `srt_converter.py` | Plain text → SRT + `script-for-TTS.txt` (standard library only). |
| `Master Prompt.txt` | The niche bible: locked heroine, story soul, safety rules, packaging engine. |
| `CLAUDE.md` | Project instructions + the **"write N scripts"** trigger. Set your path here. |
| `.claude/skills/` | Three bundled skills the workflow depends on (auto-discovered). |
| `Reference Script/` | Optional inspiration scripts — skimmed for rhythm only, never copied. |
| `PIPELINE-README.md` | Detailed phase-by-phase documentation. |
| `SETUP.md` | One-time setup. |

## Requirements

- Claude Code with the **Workflow** tool and **Opus** access.
- **Python 3** on PATH.

## Output

`Output/Batch-<timestamp>/` — one folder per story (`NN-<title-slug>/`) containing the narration, full
script, SRT, `script-for-TTS.txt`, and image prompts; plus a batch-level `QC-REPORT.txt`.

## Note on originality

Scripts are 100% original. Anything in `Reference Script/` informs emotional pacing only and is never
copied. `Master Prompt.txt` is the project's own creative bible.
