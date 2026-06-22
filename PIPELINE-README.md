# Frontier Script Pipeline

Automated pipeline: **write N original 1860s frontier YouTube scripts → policy-check → fix → TTS-normalize → SRT → character & scene image prompts.**

## How to trigger

Just say: **"Write 5 scripts"** (any number). Claude runs `write-scripts.workflow.js`.

You can also seed it: *"Write 3 scripts, lean toward winter/blizzard settings."*

## What happens (6 phases)

| Phase | Model | What it does | Verified by |
|-------|-------|--------------|-------------|
| Angles | Opus | Invents N distinct, original premises from the variation banks (no two share circumstance/setting/threat). | angle count == N |
| Write | Opus | Writes one ~6,500-word narration + YouTube kit (with explicit "don't" constraints). Saves a clean `-narration.txt` AND the full `script-N.txt` (split by a fixed `===PRODUCTION KIT===` divider). | `wc -w` ≥ 5,000, divider + disclaimer present, **then an independent Sonnet reviewer** checks Master-Prompt "soul" (locked heroine, MODE A originality, period truth, wildcard, voice, safety); on fail an isolated reviser fixes and it re-reviews |
| Policy | Sonnet | `script-policy-check` skill screens the narration file. | structured verdict |
| Fix | Sonnet | **Isolated** agent (sees only the narration + fix notes) applies fixes to *both* files, then **re-runs** policy. Skipped only if the script passed clean. | re-check verdict |
| Normalize | Sonnet | `english-tts-normalization` skill → a temporary TTS-source file (deleted after Convert). | `wc -w` ≥ 5,000 |
| Convert | Haiku | Runs `srt_converter.py` → `.srt` + `script-for-TTS.txt`, then removes the temp normalized text. | SRT blocks == TTS lines count |
| ImagePrompts | Sonnet | `srt-to-image-prompts` skill (niche-agnostic; the 1860s character/era/style is supplied by the workflow prompt) → character sheet + one prompt per SRT block. | scene count == SRT blocks |
| QC | Haiku | Writes `QC-REPORT.txt` flagging any incomplete script. | — |

**Verify-every-step:** after each stage a cheap agent runs a real shell check (`wc`, `grep`) on the file on disk — the orchestrator never trusts an agent's self-report. Each stage retries on failure (Write 2×, Normalize 2×, Convert 3×, Images 2×). If the SRT can't be verified, the image stage is **skipped and marked FAILED** rather than writing a wrong-count file. Narration text is passed by **file path**, never round-tripped through an LLM, so it stays byte-exact.

**Producer ≠ reviewer (quality gate):** the Write stage adds an *independent* reviewer agent that did not write the script and judges it against the Master Prompt's rubric; an isolated reviser fixes any issues and the reviewer re-checks (red→green). Policy fixes likewise record the risk level **before and after** as evidence. Borrowed from the `superpowers` plugin's verification/subagent-review architecture.

**Anti-rationalization constraints:** the writer and image prompts carry explicit "do NOT" lists (no copying references, no anachronisms, no markdown in narration, exact scene count, etc.) so the model can't drift into common failure modes.

**Resumable:** pass `resume: true` in args — each stage verifies first and skips any output already correct on disk, so a half-finished batch picks up where it stopped. (The Workflow tool's `resumeFromRunId` also caches completed agent calls.)

Each script flows independently (pipeline) — script 1 can be converting while script 3 is still being written.

## Output (per batch)

`Output/Batch-<timestamp>/` — one **folder per story** named `NN-<title-slug>/`, each containing:
- `script-N.txt` — full narration + `===PRODUCTION KIT===` divider + YouTube production kit
- `script-N-narration.txt` — clean narration only (canonical input for downstream stages)
- `script-N.srt` — timestamped subtitles
- `script-for-TTS.txt` — same chunked lines as the SRT, **no timestamps**, one chunk per line (import to TTS, split voice files by linebreak)
- `script-N-image-prompts.txt` — character sheet + one scene prompt per SRT block (1:1)

The batch folder itself holds `QC-REPORT.txt` — the per-script completeness/verification report.

> Note: the TTS-normalized text is a transient input to `srt_converter.py` and is deleted after the SRT/`script-for-TTS.txt` are produced — it is no longer kept as a file.

## Files

- `write-scripts.workflow.js` — the orchestration script
- `srt_converter.py` — plain-text → SRT (port of `srt-cleaner.html`, dual mode)
- `Master Prompt.txt` — the niche bible (locked heroine, soul, safety, packaging engine)
- `Reference Script/` — competitor scripts, used **only** for angle inspiration, never copied

## Notes

- Scripts are 100% original (MODE A). References inform style/emotion only.
- Model split: **Opus** for ideation + writing, **Sonnet** for the mechanical QA/format stages.
- To change defaults (word count, # of scripts, settings), edit `write-scripts.workflow.js` or `srt_converter.py`.
