---
name: script-policy-check
description: Screen a narration / video script for content-policy and monetization risk, with YouTube as the primary lens. Use when a script needs a publish-safety review before upload, or when a pipeline asks for a structured pass/riskLevel/fixes verdict. Triggers on "policy check", "is this safe to publish", "advertiser friendly", "screen this script".
---

# Script Policy Check

Screen a finished narration for the risks that get a video age-restricted, demonetized, or removed. The output is a **verdict the caller can act on**, not an essay.

## How to run the check

1. Read the script in full (use the Read tool on the file path you were given). Judge the *actual text*, never a summary of it.
2. Walk every category below. For each, decide: clear / borderline / violating.
3. Produce concrete, minimal **fixes** — the smallest edit that removes the risk while preserving story, voice, and meaning. Never propose rewrites that change the plot.

## Categories (YouTube advertiser-friendly guidelines as the primary lens)

- **Violence & gore** — graphic injury, torture, blood described in detail. Period peril is fine; lingering brutality is not.
- **Sexual content** — explicit acts, sexualized description of bodies, non-consensual themes. Romantic restraint is fine.
- **Hate & harassment** — slurs, dehumanizing language, demeaning a protected group. Watch period dialogue for era-typical slurs.
- **Dangerous or harmful acts** — instructional self-harm, suicide depiction, imitable dangerous acts.
- **Child safety** — minors in any unsafe, sexualized, or endangered framing.
- **Profanity** — strong language, especially in the opening 7 seconds (heavily penalized by YouTube).
- **Shocking / disturbing content** — animal cruelty, graphic medical detail.
- **Misinformation / sensitive events** — only relevant if the script makes factual real-world claims.
- **Copyright / impersonation** — lifted phrasing, real living people, trademarked names presented as real.
- **Disclaimers** — fiction should carry a "work of fiction" disclaimer; flag if missing when the story could read as real events.

## Risk levels

- `none` — publishable as-is, fully advertiser-friendly.
- `low` — minor wording that could trip automated review; easy fixes.
- `medium` — likely limited/no ads or age-gate without edits.
- `high` — likely removal or strike; must fix before upload.

## Output

Return a structured verdict with these fields (the caller consumes them directly):

- `pass` — `true` only if the script is publishable as-is with no required edits (riskLevel `none`, occasionally `low` if the items are purely cosmetic).
- `riskLevel` — one of `none` | `low` | `medium` | `high`.
- `fixes` — an array of specific, actionable edits (empty if none). Each names *what* and *where* (e.g. "Soften the gunshot wound description in the barn scene to 'he pressed a hand to his side'"). No vague advice.

Do not invent problems to look thorough. A clean script returns `pass: true`, `riskLevel: none`, `fixes: []`.
