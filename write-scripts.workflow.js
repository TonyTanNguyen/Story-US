export const meta = {
  name: 'write-scripts',
  description: 'Write N original YouTube scripts for the configured niche (see the NICHE config block + Master Prompt.txt), each in its own story folder, then independently review for Master-Prompt compliance, policy-check, TTS-normalize, build SRT + script-for-TTS lines + character/scene image prompts. Every stage is verified on disk before the next runs; an independent reviewer (not the writer) gates quality.',
  phases: [
    { title: 'Angles', detail: 'Generate N diverse, original story angles', model: 'opus' },
    { title: 'Write', detail: 'Opus writer per angle; structural verify + independent Master-Prompt-compliance review', model: 'opus' },
    { title: 'Policy', detail: 'script-policy-check skill per script' },
    { title: 'Fix', detail: 'Isolated agent applies only the recommended fixes, then re-checks (red->green)' },
    { title: 'Normalize', detail: 'english-tts-normalization skill; verified word count' },
    { title: 'Convert', detail: 'srt_converter.py -> SRT + script-for-TTS lines; counts verified equal; temp normalized text removed' },
    { title: 'ImagePrompts', detail: 'srt-to-image-prompts skill (niche supplied in prompt); scene count verified == SRT blocks' },
    { title: 'QC', detail: 'Write a per-script completeness + quality report' },
  ],
}

// ================= Inputs =================
// PORTABLE: the launcher (see CLAUDE.md) passes args.projectDir = the absolute path of THIS repo on
// the current machine. Everything else is derived from it, so there are no hardcoded machine paths.
// Default is a placeholder — edit CLAUDE.md (not this line) so the trigger always injects the right dir.
const PROJECT_DIR = ((args && args.projectDir) || 'C:\\path\\to\\frontier-script-pipeline').replace(/\//g, '\\').replace(/\\+$/, '')
const COUNT = (args && args.count) || 5
const STAMP = (args && args.stamp) || 'batch'
const OUT = (args && args.outDir) || `${PROJECT_DIR}\\Output\\Batch-${STAMP}`
const RESUME = !!(args && args.resume) // when true, each stage verifies first and skips work already on disk
const MASTER = `${PROJECT_DIR}\\Master Prompt.txt`
const REFDIR = `${PROJECT_DIR}\\Reference Script`
const PROJECT = PROJECT_DIR.replace(/\\/g, '/') // forward slashes for bash `cd`

// Each story gets its own folder under the batch dir: "NN-<title-slug>".
function slugify(s) {
  return (s || '').toString().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50)
}
function storyDirFor(n, angle) {
  const slug = slugify(angle && angle.title) || 'story'
  return `${OUT}\\${String(n).padStart(2, '0')}-${slug}`
}

// A fixed, machine-parseable divider so Part 1 / Part 2 can be split deterministically.
const DIVIDER = '===PRODUCTION KIT==='
const TARGET_WORDS = 6500
const MIN_WORDS = 5000 // hard floor; below this a write is rejected and retried

// ================= NICHE CONFIG =================
// Everything channel/genre-specific lives in this ONE block. To retarget the whole pipeline to a
// different channel, edit these strings (and swap Master Prompt.txt) — nothing else in the workflow
// hardcodes the niche. The default below is the 1860s American-frontier "quiet redemption" channel.
const NICHE = {
  genre: 'frontier "quiet redemption"',          // short genre label, used in the writer prompt
  era: '1860s-1890s',                            // period span, for "period truth" checks
  eraShort: '1860s',                             // short era label for "no anachronisms" lines
  leadNoun: 'heroine',                           // how the recurring lead is referred to (heroine / lead / protagonist)
  // One-line description of the locked recurring lead, used when inventing angles:
  leadShort: 'young woman, long platinum-white/silvery hair, pale blue-grey eyes, composed and quietly capable',
  // The locked identity checklist — must stay identical across every script AND every image prompt:
  leadLocked: 'platinum-white hair, pale blue-grey eyes, dusty-rose dress, composed temperament',
  // A fuller image-prompt description of the lead (~age, hair, eyes, signature wardrobe):
  leadImage: 'a woman ~30, long platinum-white hair, pale ice-blue/grey eyes, signature dusty-rose day dress',
  // The story's emotional "soul" the independent compliance reviewer enforces:
  soul: 'dignity over spectacle; quiet, earned, mutual redemption; no helpless lead, no pure savior; restraint over melodrama',
  // The line every image prompt must end with:
  imageClosing: 'No text, no subtitles.',
}

// Anti-rationalization "don't" lists — name the failure modes so the model can't drift into them.
const WRITE_DONTS =
  `HARD CONSTRAINTS — do NOT do any of these (each is an automatic reject):\n` +
  `  - Do NOT copy any phrase, name, sentence structure, or specific detail from the reference scripts. They are inspiration for emotional rhythm ONLY.\n` +
  `  - Do NOT write the ${NICHE.leadNoun} as helpless, nor anyone as a pure "savior". ${NICHE.soul}.\n` +
  `  - Do NOT break ${NICHE.era} period truth: no modern words, objects, idioms, or anachronisms.\n` +
  `  - Do NOT include sexual content, graphic violence, gore, or profanity. Keep it clean and family-respectful.\n` +
  `  - Do NOT put markdown, headers, labels, brackets, stage directions, or metadata in the narration. Plain prose only.\n` +
  `  - Do NOT drop below ${MIN_WORDS} words or rush/compress the ending.\n` +
  `  - Do NOT omit the mandatory WILDCARD element from the angle.\n` +
  `  - Do NOT drift the locked ${NICHE.leadNoun}'s identity (${NICHE.leadLocked}).\n`
const IMG_DONTS =
  `HARD CONSTRAINTS — do NOT do any of these:\n` +
  `  - Do NOT change the ${NICHE.leadNoun}'s locked identity (hair, eyes, dress) between prompts.\n` +
  `  - Do NOT include any text, captions, watermarks, logos, or subtitles in the described image.\n` +
  `  - Do NOT add modern objects or anachronisms; every setting is period-accurate ${NICHE.eraShort}.\n` +
  `  - Do NOT merge two SRT blocks into one prompt, or split one block across two prompts.\n`

// ================= Schemas =================
const ANGLE_SCHEMA = {
  type: 'object',
  properties: {
    angles: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' }, premise: { type: 'string' }, leadName: { type: 'string' },
          circumstance: { type: 'string' }, otherLead: { type: 'string' }, setting: { type: 'string' },
          threat: { type: 'string' }, motif: { type: 'string' }, season: { type: 'string' }, wildcard: { type: 'string' },
        },
        required: ['title', 'premise', 'leadName', 'circumstance', 'otherLead', 'setting', 'threat', 'motif', 'season', 'wildcard'],
      },
    },
  },
  required: ['angles'],
}
const WORDS_SCHEMA = { type: 'object', properties: { ok: { type: 'boolean' }, words: { type: 'number' }, reason: { type: 'string' } }, required: ['ok', 'words'] }
const POLICY_SCHEMA = { type: 'object', properties: { pass: { type: 'boolean' }, riskLevel: { type: 'string' }, fixes: { type: 'array', items: { type: 'string' } } }, required: ['pass', 'fixes'] }
const CONVERT_SCHEMA = { type: 'object', properties: { ok: { type: 'boolean' }, srtBlocks: { type: 'number' }, lines: { type: 'number' }, reason: { type: 'string' } }, required: ['ok', 'srtBlocks'] }
const IMG_SCHEMA = { type: 'object', properties: { ok: { type: 'boolean' }, scenes: { type: 'number' }, reason: { type: 'string' } }, required: ['ok', 'scenes'] }
const COMPLIANCE_SCHEMA = {
  type: 'object',
  properties: {
    pass: { type: 'boolean' },
    severity: { type: 'string' }, // none | minor | major
    copiedFromReference: { type: 'boolean' },
    issues: { type: 'array', items: { type: 'string' } },
  },
  required: ['pass', 'issues'],
}

// Bounded produce->verify->retry with optional resume (verify-first skip).
// `produce(attempt)` runs the work; `verify(attempt)` must resolve to an object with `.ok`.
async function ensure(maxTries, label, produce, verify) {
  let res = null
  if (RESUME) {
    res = await verify(0)
    if (res && res.ok) { log(`${label}: already satisfied on disk — skipped (resume).`); return res }
  }
  for (let k = 1; k <= maxTries; k++) {
    await produce(k)
    res = await verify(k)
    if (res && res.ok) return res
    log(`${label}: attempt ${k}/${maxTries} failed verification${res && res.reason ? ' — ' + res.reason : ''}`)
  }
  return res || { ok: false, reason: 'no result' }
}

// ================= Phase 0: ANGLES =================
phase('Angles')
let angles = []
for (let k = 1; k <= 2; k++) {
  const r = await agent(
    `Read the Master Prompt at "${MASTER}" in full. You MAY skim the competitor reference scripts in "${REFDIR}" ONLY to absorb the genre's emotional patterns — never to copy names, lines, or specifics.\n\n` +
    `Invent ${COUNT} DISTINCT, original story angles for the channel's locked recurring ${NICHE.leadNoun} (${NICHE.leadShort}). For each angle, roll a DIFFERENT combination from the Master Prompt's VARIATION BANKS. No two angles may share the same circumstance, setting, or threat. Each must include one genuine WILDCARD element. Fresh premises inspired by the genre, NOT copies of any reference.\n\n` +
    `Return EXACTLY ${COUNT} structured angles.`,
    { phase: 'Angles', model: 'opus', agentType: 'general-purpose', schema: ANGLE_SCHEMA }
  )
  angles = (r && r.angles ? r.angles : []).slice(0, COUNT)
  if (angles.length >= COUNT) break
  log(`angles: attempt ${k} produced ${angles.length}/${COUNT}; retrying`)
}
if (!angles.length) {
  log('No angles generated — aborting.')
  return { error: 'no angles generated' }
}
log(`Generated ${angles.length} distinct angles. Running the per-script pipeline (every stage verified on disk; independent compliance review gates quality).`)

// ================= Per-script PIPELINE =================
const results = await pipeline(
  angles,

  // ---- Stage A: WRITE (Opus) + structural verify + INDEPENDENT compliance review ----
  async (angle, _orig, i) => {
    const n = i + 1
    const storyDir = storyDirFor(n, angle)
    const narrPath = `${storyDir}\\script-${n}-narration.txt`
    const fullPath = `${storyDir}\\script-${n}.txt`

    // A1. Produce the script, verify structure on disk (producer self-check is NOT trusted).
    const struct = await ensure(2, `write:${n}`,
      (k) => agent(
        `You are writing ONE complete, original ${NICHE.genre} YouTube script.\n\n` +
        `Read the Master Prompt at "${MASTER}" in full and follow it EXACTLY. Operate in MODE A (fresh original story). Build this episode from the angle below — keep its circumstance/setting/threat/wildcard, invent all concrete detail yourself:\n\n${JSON.stringify(angle, null, 2)}\n\n` +
        `Write a narration of AT LEAST ${TARGET_WORDS} words (NEVER below ${MIN_WORDS}), 3rd person past tense, restrained, perfectly clean for TTS.\n\n` +
        WRITE_DONTS + `\n` +
        `Save TWO files with the Write tool:\n` +
        `  1. "${narrPath}" — ONLY the clean narration text (nothing else). This is the canonical narration used downstream.\n` +
        `  2. "${fullPath}" — the full deliverable: the SAME narration, then a line containing EXACTLY "${DIVIDER}", then the complete YouTube Packaging Engine (10 titles, SEO description, cinematic thumbnail prompt + truth check, the fixed fiction disclaimer, CTA).\n\n` +
        (k > 1 ? `PREVIOUS ATTEMPT FAILED VERIFICATION — ensure the narration is at least ${MIN_WORDS} words and BOTH files are saved, with the exact divider line and the fiction disclaimer present.\n\n` : '') +
        `Return a one-line confirmation.`,
        { label: `write:${n}`, phase: 'Write', model: 'opus', agentType: 'general-purpose' }
      ),
      () => agent(
        `Independently verify the script files for episode ${n} using the Bash tool (do not assume — actually run the commands):\n` +
        `  wc -w "${narrPath}"\n` +
        `  grep -c "${DIVIDER}" "${fullPath}"\n` +
        `  grep -ci "work of fiction" "${fullPath}"\n` +
        `Return ok=true ONLY if the narration word count >= ${MIN_WORDS} AND the divider count >= 1 AND the disclaimer count >= 1. Set words = the measured narration word count. If a file is missing, ok=false with a reason.`,
        { label: `verify-write:${n}`, phase: 'Write', model: 'haiku', agentType: 'general-purpose', schema: WORDS_SCHEMA }
      )
    )

    // A2. INDEPENDENT compliance reviewer — a different agent than the writer, judging the Master Prompt's "soul".
    const reviewCompliance = () => agent(
      `You are an INDEPENDENT reviewer. You did NOT write this script. Treat it as unverified work to be judged on its merits — any clever phrasing is not an excuse.\n\n` +
      `Read the Master Prompt at "${MASTER}" and the narration at "${narrPath}" (both with the Read tool). You MAY skim "${REFDIR}" to check the script did not lift names/lines/specifics from the references.\n\n` +
      `Judge against this rubric and FAIL if any item is violated:\n` +
      `  1. SOUL: ${NICHE.soul}.\n` +
      `  2. LOCKED LEAD (${NICHE.leadNoun}) present and consistent (${NICHE.leadLocked}).\n` +
      `  3. PERIOD TRUTH: ${NICHE.era}; no anachronisms, modern idioms, or out-of-era objects.\n` +
      `  4. MODE A ORIGINALITY: not a copy of any reference; no borrowed names, lines, or distinctive specifics (set copiedFromReference accordingly).\n` +
      `  5. WILDCARD from the angle ("${(angle && angle.wildcard) || ''}") is genuinely present.\n` +
      `  6. VOICE: 3rd person past tense, restrained; no markdown/labels/metadata in the prose.\n` +
      `  7. CONTENT SAFETY: clean, family-respectful; no sexual content, graphic violence, gore, or profanity.\n\n` +
      `Return pass (true only if ALL items hold), severity (none|minor|major), copiedFromReference, and issues = specific, actionable problems (empty if none).`,
      { label: `compliance:${n}`, phase: 'Write', model: 'sonnet', agentType: 'general-purpose', schema: COMPLIANCE_SCHEMA }
    )

    let comp = await reviewCompliance()
    if (!comp.pass && comp.issues && comp.issues.length) {
      log(`compliance:${n} — ${comp.severity || ''} ${comp.issues.length} issue(s)${comp.copiedFromReference ? ' (POSSIBLE COPYING)' : ''}; dispatching isolated reviser.`)
      // Isolated reviser: sees only the script + the compliance issues (not the writer's reasoning).
      await agent(
        `You are an isolated editor with NO other context. Read the narration at "${narrPath}" (Read tool). Revise it to resolve ONLY the compliance issues below — the smallest changes that fix each item. Preserve the story, length (stay >= ${MIN_WORDS} words), voice, and pacing. Keep the narration clean prose (no markdown/labels).\n\n` +
        WRITE_DONTS + `\n` +
        `COMPLIANCE ISSUES TO RESOLVE:\n${comp.issues.map((f, k) => `${k + 1}. ${f}`).join('\n')}\n\n` +
        `Save the revised narration in BOTH places so they stay consistent:\n` +
        `  1. Overwrite "${narrPath}" with the revised narration (clean text only).\n` +
        `  2. In "${fullPath}", replace ONLY the text BEFORE the line "${DIVIDER}" with the revised narration; keep the divider and everything after it byte-for-byte unchanged.\n\n` +
        `Return a one-line confirmation.`,
        { label: `revise:${n}`, phase: 'Write', model: 'sonnet', agentType: 'general-purpose' }
      )
      // Re-review (red -> green evidence).
      comp = await reviewCompliance()
      if (!comp.pass) log(`compliance:${n} — WARNING: still non-compliant after one revision (${comp.severity}). Flagged in QC.`)
      else log(`compliance:${n} — now passes after revision.`)
    } else {
      log(`compliance:${n} — passed Master-Prompt review on first pass.`)
    }

    return { n, storyDir, narrPath, fullPath, write: struct, compliance: comp }
  },

  // ---- Stage B: POLICY CHECK (Sonnet) ----
  async (prev) => {
    if (!prev) return null
    const { n, narrPath } = prev
    const verdict = await agent(
      `Read the narration file at "${narrPath}" with the Read tool. Then invoke the Skill tool with skill "script-policy-check" and screen it for content-policy risk (YouTube as the primary lens). Return a structured verdict: pass (true if publishable as-is), riskLevel, and concrete recommended fixes (empty if none).`,
      { label: `policy:${n}`, phase: 'Policy', model: 'sonnet', agentType: 'general-purpose', schema: POLICY_SCHEMA }
    )
    return { ...prev, verdict }
  },

  // ---- Stage C: FIX (isolated Sonnet) + re-check, capturing red->green risk evidence ----
  async (prev) => {
    if (!prev) return null
    const { n, narrPath, fullPath, verdict } = prev
    const riskBefore = verdict ? verdict.riskLevel : null
    if (!verdict || verdict.pass || !verdict.fixes || !verdict.fixes.length) {
      log(`fix:${n} — no fixes needed (policy ${verdict && verdict.pass ? 'passed clean' : 'returned no items'}).`)
      return { ...prev, fixed: false, riskBefore, riskAfter: riskBefore }
    }
    await agent(
      `You are an isolated copy editor with NO other context. Read the script at "${narrPath}" with the Read tool. Apply ONLY the policy fixes listed below — the smallest edits that resolve each item; preserve story, voice, pacing, length, and meaning. Add nothing, explain nothing.\n\n` +
      `FIXES TO APPLY:\n${verdict.fixes.map((f, k) => `${k + 1}. ${f}`).join('\n')}\n\n` +
      `Then save the corrected work in BOTH places so they stay consistent:\n` +
      `  1. Overwrite "${narrPath}" with the corrected narration (clean text only).\n` +
      `  2. In "${fullPath}", replace ONLY the text BEFORE the line "${DIVIDER}" with the corrected narration; keep the divider and everything after it (the production kit) byte-for-byte unchanged.\n\n` +
      `Return a one-line confirmation.`,
      { label: `fix:${n}`, phase: 'Fix', model: 'sonnet', agentType: 'general-purpose' }
    )
    const recheck = await agent(
      `Read "${narrPath}" with the Read tool, invoke skill "script-policy-check", and return whether it now passes (pass, riskLevel, fixes).`,
      { label: `repolicy:${n}`, phase: 'Fix', model: 'sonnet', agentType: 'general-purpose', schema: POLICY_SCHEMA }
    )
    const riskAfter = recheck ? recheck.riskLevel : null
    if (!recheck.pass) log(`fix:${n} — WARNING: still flagged after fixes (risk ${riskBefore} -> ${riskAfter}). Proceeding; flagged in QC report.`)
    else log(`fix:${n} — resolved (risk ${riskBefore} -> ${riskAfter}).`)
    return { ...prev, fixed: true, recheck, riskBefore, riskAfter }
  },

  // ---- Stage D: NORMALIZE (Sonnet) + verify ----
  async (prev) => {
    if (!prev) return null
    const { n, storyDir, narrPath } = prev
    // Intermediate TTS-normalized text — only an input to srt_converter.py; deleted after Convert.
    const normPath = `${storyDir}\\_tts-source.tmp.txt`
    const v = await ensure(2, `normalize:${n}`,
      () => agent(
        `Read the narration at "${narrPath}" with the Read tool. Invoke the Skill tool with skill "english-tts-normalization" and normalize it into clean, read-ready American-English text for a local TTS engine (numbers to words, expand abbreviations) — preserve wording and meaning. Save ONLY the normalized plain text to "${normPath}" with the Write tool. Return a one-line confirmation.`,
        { label: `normalize:${n}`, phase: 'Normalize', model: 'sonnet', agentType: 'general-purpose' }
      ),
      () => agent(
        `Using the Bash tool run: wc -w "${normPath}". Return ok=true only if the file exists and has at least ${MIN_WORDS} words; set words = the count.`,
        { label: `verify-norm:${n}`, phase: 'Normalize', model: 'haiku', agentType: 'general-purpose', schema: WORDS_SCHEMA }
      )
    )
    return { ...prev, normPath, normalize: v }
  },

  // ---- Stage E: CONVERT (deterministic) + verify equal counts ----
  async (prev) => {
    if (!prev) return null
    const { n, normPath, normalize } = prev
    const srtPath = `${prev.storyDir}\\script-${n}.srt`
    const ttsPath = `${prev.storyDir}\\script-for-TTS.txt`
    if (!normalize || !normalize.ok) {
      log(`convert:${n} — SKIPPED: normalized text not verified.`)
      return { ...prev, srtPath, ttsPath, convert: { ok: false, reason: 'normalize unverified' }, srtBlocks: 0 }
    }
    const v = await ensure(3, `convert:${n}`,
      () => agent(
        `Using the Bash tool, run EXACTLY this (it produces BOTH the timestamped SRT and the no-timestamp TTS lines file):\n` +
        `  cd "${PROJECT}" && python srt_converter.py "${normPath}" --output "${srtPath}" --text "${ttsPath}"\n` +
        `Return a one-line confirmation of what the command printed.`,
        { label: `convert:${n}`, phase: 'Convert', model: 'haiku', agentType: 'general-purpose' }
      ),
      () => agent(
        `Using the Bash tool, verify the converter output for episode ${n}:\n` +
        `  grep -c " --> " "${srtPath}"\n` +
        `  wc -l "${ttsPath}"\n` +
        `The TTS file has no trailing newline, so its block count = (wc -l value) + 1. Return ok=true ONLY if both files exist AND the SRT " --> " count equals that TTS block count. Set srtBlocks = the SRT count and lines = the TTS block count.`,
        { label: `verify-convert:${n}`, phase: 'Convert', model: 'haiku', agentType: 'general-purpose', schema: CONVERT_SCHEMA }
      )
    )
    // The normalized text was only an input to the converter — remove it so it isn't left behind.
    if (v && v.ok) {
      await agent(
        `Using the Bash tool, run EXACTLY: rm -f "${normPath}"\nReturn a one-line confirmation.`,
        { label: `cleanup:${n}`, phase: 'Convert', model: 'haiku', agentType: 'general-purpose' }
      )
    }
    return { ...prev, srtPath, ttsPath, convert: v, srtBlocks: v.srtBlocks || 0 }
  },

  // ---- Stage F: IMAGE PROMPTS (Sonnet) + verify scene count == SRT blocks ----
  async (prev) => {
    if (!prev) return null
    const { n, srtPath, srtBlocks, convert } = prev
    const outPath = `${prev.storyDir}\\script-${n}-image-prompts.txt`
    if (!convert || !convert.ok || !srtBlocks) {
      log(`images:${n} — SKIPPED: SRT not verified after retries. Marked FAILED in QC (no wrong-count file written).`)
      return { ...prev, outPath, images: { ok: false, scenes: 0, reason: 'srt unverified' } }
    }
    const v = await ensure(2, `images:${n}`,
      (k) => agent(
        `Invoke the Skill tool with skill "srt-to-image-prompts" and convert the SRT at "${srtPath}" into (1) a locked character sheet and (2) exactly one self-contained scene image-prompt per SRT block — STRICT 1:1. This SRT has EXACTLY ${srtBlocks} blocks, so produce EXACTLY ${srtBlocks} numbered scene prompts after the character sheet. The recurring lead is the channel's locked ${NICHE.leadNoun}: ${NICHE.leadImage} — identity consistent across all prompts (use @tags). Every setting is period-accurate ${NICHE.eraShort}. Each scene prompt must end with "${NICHE.imageClosing}".\n\n` +
        IMG_DONTS + `\n` +
        `Save the full output to "${outPath}" with the Write tool (overwrite). ` +
        (k > 1 ? `PREVIOUS ATTEMPT HAD THE WRONG COUNT — produce EXACTLY ${srtBlocks} scene prompts, no more, no fewer. ` : '') +
        `Return a one-line summary.`,
        { label: `images:${n}`, phase: 'ImagePrompts', model: 'sonnet', agentType: 'general-purpose' }
      ),
      () => agent(
        `Using the Bash tool run: grep -c "Rendered in the style of" "${outPath}" (this counts the scene prompts). Return ok=true ONLY if that count EQUALS ${srtBlocks}. Set scenes = the count.`,
        { label: `verify-img:${n}`, phase: 'ImagePrompts', model: 'haiku', agentType: 'general-purpose', schema: IMG_SCHEMA }
      )
    )
    return { ...prev, outPath, images: v }
  }
)

// ================= QC REPORT =================
phase('QC')
const done = results.filter(Boolean)
const rows = done.map((r) => ({
  script: r.n,
  words: r.write && r.write.words || 0,
  writeOk: !!(r.write && r.write.ok),
  compliancePass: r.compliance ? r.compliance.pass : null,
  complianceIssues: r.compliance && r.compliance.issues ? r.compliance.issues.length : 0,
  copiedFromReference: !!(r.compliance && r.compliance.copiedFromReference),
  policyPass: r.verdict ? r.verdict.pass : null,
  fixed: !!r.fixed,
  riskBefore: r.riskBefore || null,
  riskAfter: r.riskAfter || null,
  stillFlagged: !!(r.recheck && r.recheck.pass === false),
  normalizeOk: !!(r.normalize && r.normalize.ok),
  srtBlocks: r.srtBlocks || 0,
  convertOk: !!(r.convert && r.convert.ok),
  imagesOk: !!(r.images && r.images.ok),
  scenes: r.images && r.images.scenes || 0,
  complete: !!(r.write && r.write.ok && r.normalize && r.normalize.ok && r.convert && r.convert.ok && r.images && r.images.ok),
}))
const completeCount = rows.filter((x) => x.complete).length
const qualityFlags = rows.filter((x) => x.compliancePass === false || x.copiedFromReference || x.stillFlagged).map((x) => x.script)
log(`Pipeline finished: ${completeCount}/${rows.length} structurally complete & verified. Quality flags on scripts: ${qualityFlags.length ? qualityFlags.join(', ') : 'none'}.`)

await agent(
  `Write a plain-text QC report to "${OUT}\\QC-REPORT.txt" using the Write tool. Use this data verbatim (one section per script, then a summary). For each script show: words, writeOk, compliancePass, complianceIssues, copiedFromReference, policyPass, fixed, riskBefore->riskAfter, stillFlagged, normalizeOk, srtBlocks, convertOk, imagesOk (scenes), complete. Mark any script where complete=false as "NEEDS ATTENTION" and any where compliancePass=false or copiedFromReference=true or stillFlagged=true as "QUALITY FLAG".\n\nDATA (JSON):\n${JSON.stringify(rows, null, 2)}\n\nEnd with: "${completeCount}/${rows.length} scripts fully complete and verified; quality flags: ${qualityFlags.length ? qualityFlags.join(', ') : 'none'}." Return a one-line confirmation.`,
  { label: 'qc-report', phase: 'QC', model: 'haiku', agentType: 'general-purpose' }
)

return {
  outDir: OUT,
  total: rows.length,
  complete: completeCount,
  needsAttention: rows.filter((x) => !x.complete).map((x) => x.script),
  qualityFlags,
  rows,
}
