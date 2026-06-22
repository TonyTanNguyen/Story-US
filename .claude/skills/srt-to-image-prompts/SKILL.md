---
name: srt-to-image-prompts
description: Turn an SRT subtitle file into a locked character/style sheet plus exactly one self-contained image-generation prompt per subtitle block (strict 1:1), for any niche, era, or visual style. The caller supplies the recurring characters, setting/period, and art direction; this skill enforces the structure and consistency. Use when converting a timed script/SRT into scene-by-scene image prompts, or when a pipeline asks for "image prompts from the SRT".
---

# SRT → Image Prompts (any niche)

Convert a timed SRT into illustration prompts a text-to-image model can render directly. This skill owns
the **mechanics** — strict one-prompt-per-block mapping, a reusable character/style sheet, and
self-contained prompts. The **niche** (who the recurring characters are, the era/setting, and the art
style) is supplied by the caller; honor whatever they provide and never hardcode a genre.

## 1. Read the inputs

- Open the SRT (Read tool) and count the subtitle blocks — each block is `index / timestamp / text`.
- Read the caller's brief: recurring characters and their locked appearance, the setting/period, the
  intended art style, and any "must end with" line. If the caller did not specify a style or period,
  infer a coherent one from the script and state it explicitly in the style sheet so it stays consistent.

## 2. Part 1 — Character & Style Sheet (write once, at the top)

Define every recurring entity with an `@tag` so the look stays consistent across all scenes:

- One `@tag` per recurring character (and key location / animal / object), each with a short, **fixed**
  physical description taken from the caller's brief.
- A `STYLE:` line capturing the art direction and the period/setting, so every scene can restate it.

Whatever appearance you assign to a `@tag` is **locked** — never change it between prompts.

## 3. Part 2 — Scene Prompts (one per SRT block)

Produce **exactly one scene prompt per SRT block, in order. Strict 1:1.** If the SRT has 84 blocks,
produce 84 scene prompts. Never merge two blocks into one prompt or split one block across two. Number
each prompt to match its block (`Scene 1`, `Scene 2`, …).

Each prompt must be **self-contained** — the image model sees only that one prompt, so restate the
relevant `@tag` descriptions every time rather than referring back. Each scene prompt MUST:

- Depict the moment described by that block's subtitle text.
- Restate the appearance of any character present (pull from the character sheet via `@tag`).
- Specify setting, time of day, weather/season, framing (wide / medium / close), and mood/lighting.
- Stay consistent with the caller's stated **period/setting** — no anachronisms or objects that break it.
- Contain the exact phrase **`Rendered in the style of`** followed by the caller's art direction
  (e.g. `Rendered in the style of a warm, painterly cinematic oil illustration, soft natural light`).
  Use this phrase **once in every scene prompt** — it is the rendering directive and a required marker.
- End with the caller's required closing line if given; otherwise end with **`No text, no subtitles.`**

### Hard constraints — do NOT

- Do NOT change any `@tag`'s locked appearance between prompts.
- Do NOT include any text, captions, watermarks, logos, or subtitles in the described image.
- Do NOT introduce objects or details that break the caller's stated period/setting.
- Do NOT merge two SRT blocks into one prompt, or split one block across two prompts.
- Do NOT drift the scene count — the number of scene prompts must equal the number of SRT blocks, exactly.

## Output shape

```
CHARACTER & STYLE SHEET
STYLE: <art direction + period/setting>
@<character>: <locked description>
@<other entity>: <description>
...

Scene 1
<self-contained prompt> ... Rendered in the style of <art direction>. <required closing line>

Scene 2
<self-contained prompt> ... Rendered in the style of <art direction>. <required closing line>
```

Save the full output to the path the caller specifies, then report the scene count so it can be checked
against the SRT block count.
