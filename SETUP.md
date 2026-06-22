# Setup

Follow these once. Then trigger the pipeline by telling Claude **"write 5 scripts"** (any number).

## 1. Get the repo

```
git clone <repo-url> frontier-script-pipeline
cd frontier-script-pipeline
```

(Or unzip the folder anywhere.)

## 2. Install Python 3

The Convert stage runs `python srt_converter.py`. You need Python 3 on your PATH.

- Windows: install from python.org and tick **"Add Python to PATH"**. Verify: `python --version`.
- macOS/Linux: Python 3 is usually present as `python3`. If `python` isn't found, the workflow's
  Convert stage calls `python` — either alias it (`alias python=python3`) or adjust the command in
  `write-scripts.workflow.js` (search for `python srt_converter.py`).

No third-party packages are needed — `srt_converter.py` uses only the standard library.

## 3. Claude Code requirements

- A Claude Code build that has the **Workflow** tool.
- Access to the **Opus** model (the Angles and Write stages request it). If you don't have Opus,
  open `write-scripts.workflow.js` and change the `model: 'opus'` options to a model you have.

## 4. Point the project at itself

Open `CLAUDE.md` and set **PROJECT ROOT** to this folder's absolute path. That's the only path you edit.

## 5. The bundled skills

Three skills live in `.claude/skills/` (`script-policy-check`, `english-tts-normalization`,
`srt-to-image-prompts`). Because they sit in this repo's `.claude/skills/`, Claude Code
auto-discovers them whenever you open this folder — **no install step**. Don't move or delete them; the
workflow invokes them by name.

If you'd rather have them available in *every* project, copy those three folders into `~/.claude/skills/`.

## 6. Run it

Open this folder in Claude Code and say:

```
write 5 scripts
```

Output lands in `Output/Batch-<timestamp>/`, one folder per story, with a `QC-REPORT.txt` at the batch root.

## Optional

- Drop your own inspiration scripts into `Reference Script/` — they are skimmed for emotional rhythm
  only and never copied. Leaving the folder empty is fine.
- Tune defaults (word count, scripts per run) at the top of `write-scripts.workflow.js`.
