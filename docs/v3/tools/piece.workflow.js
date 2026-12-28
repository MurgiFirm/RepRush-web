export const meta = {
  name: 'build-piece',
  description: 'Build pieces of RepRush v3 in one squad copy: code, check, review, fix',
  phases: [
    { title: 'Code', detail: 'Sonnet builds from the brief', model: 'sonnet' },
    { title: 'Run', detail: 'Haiku runs the checks and reports facts', model: 'haiku' },
    { title: 'Review', detail: 'Opus tries to break it', model: 'opus' },
    { title: 'Fix', detail: 'at most two rounds', model: 'sonnet' },
  ],
}
// args: { copy: 'c', pieces: [{ brief: 'P1-C1-front-door', notes?: '' }], ui?: boolean }
// Pieces run one after another in one copy. A piece that fails two fix rounds stops the chain: the brief is the problem.
const { copy, pieces } = args
const dir = `F:/Work/RepRush-v3/${copy}`
const main = 'F:/Work/RepRush-v3/main/docs/v3'
const base = `Work ONLY in ${dir} (its branch is already checked out; servers: node tools/stack.mjs up ${copy}). Read ${dir}/docs/v3/HANDBOOK.md first and obey it. The owner's OpenPencil design is the law: reference pictures are F:/Work/RepRush-v3/main/tools/design-ref/out/<screen id>.png and _components.png, _foundations.png.`
const REPORT = { type: 'object', required: ['done', 'proof', 'commits', 'notDone', 'asks'], properties: {
  done: { type: 'boolean', description: 'true only if everything in the brief is built and its proof ran green' },
  proof: { type: 'string', description: 'commands run and their real results' },
  commits: { type: 'array', items: { type: 'string' } },
  notDone: { type: 'array', items: { type: 'string' } },
  asks: { type: 'array', items: { type: 'string' }, description: 'things only the Director may change, or errors in the brief' } } }
const FACTS = { type: 'object', required: ['results', 'gitClean'], properties: {
  results: { type: 'array', items: { type: 'object', required: ['command', 'passed', 'output'], properties: { command: { type: 'string' }, passed: { type: 'boolean' }, output: { type: 'string', description: 'the last lines, copied exactly' } } } },
  gitClean: { type: 'boolean' }, pictures: { type: 'array', items: { type: 'string' } } } }
const VERDICT = { type: 'object', required: ['pass', 'findings', 'tested'], properties: {
  pass: { type: 'boolean', description: 'true when no serious or medium finding is left' },
  findings: { type: 'array', items: { type: 'object', required: ['severity', 'where', 'problem', 'fix'], properties: { severity: { enum: ['serious', 'medium', 'small'] }, where: { type: 'string' }, problem: { type: 'string', description: 'steps, what happened, what should happen' }, fix: { type: 'string' } } } },
  briefIsWrong: { type: 'string', description: 'only if the brief itself asks for the wrong thing' },
  tested: { type: 'array', items: { type: 'string' }, description: 'what you did and saw, edge cases by number' } } }

const out = []
for (const p of pieces) {
  const brief = `${main}/briefs/${p.brief}.md`, extra = p.notes ? `\nFrom the Director (this wins over the brief): ${p.notes}` : ''
  let report = await agent(`You are the coder. ${base}\nBuild exactly what this brief says: ${brief}. Contracts it names are in ${main}/contracts/.${extra}\nWhen it is built, run its "Prove it" section, then \`bash tools/check.sh\` with your web server stopped. Commit in small conventional commits with no AI credit line. Stop your servers. Report plainly: a failure you admit costs nothing, one you hide costs a round.`, { label: `code ${p.brief}`, phase: 'Code', model: 'sonnet', schema: REPORT })
  if (!report) { out.push({ brief: p.brief, state: 'coder died' }); break }
  let verdict = null, round = 0
  while (true) {
    const facts = await agent(`You are the runner: you run things and copy down what happened. You never judge and never change a file. ${base}\n1. \`git status --short\` and \`git log --oneline v3..HEAD\`. 2. \`node tools/stack.mjs down ${copy}\` then \`bash tools/check.sh\`. 3. \`node tools/stack.mjs up ${copy} --build --prod\`, then every command in the "Prove it" section of ${brief} that is not a build or a stack command; run independent ones side by side. 4. ${p.ui ? `\`node tools/robot/robot.mjs ${copy} --only ${p.ui}\` and list the pictures it saved, with its counts of dead taps, errors and sideways scroll.` : 'Copy any ERROR lines from tools/robot/out/backend.log.'} 5. Leave the servers UP for the reviewer.`, { label: `run ${p.brief} #${round + 1}`, phase: 'Run', model: 'haiku', schema: FACTS })
    verdict = await agent(`You are the reviewer, with fresh eyes. ${base} You do not edit app code or commit.\nRead the brief ${brief} and the contracts it names in ${main}/contracts/, then the change: \`git diff v3...HEAD\` in ${dir}.${extra}\nWhat the runner saw: ${JSON.stringify(facts)}\nWhat the coder says is not done: ${JSON.stringify(report.notDone)}\nThe app is running on this copy's ports. Try to break it as a stranger, an attacker and someone on a bad connection would: do each edge case the brief names by using the app or its API, not by reading. Look hardest at lost workouts, one person seeing another's data, existing accounts locked out, and things built but wired to nothing. ${p.ui ? `Open each picture with Read, then the owner's design picture F:/Work/RepRush-v3/main/tools/design-ref/out/<id>.png, and compare them part by part. Every visible difference in spacing, size, type, colour, art or words is a medium finding or worse, unless PLAN section 4 or SCREENS.md asks for it. Any leftover of the old look is serious.` : ''} ${verdict ? `This is round ${round + 1}. Check that each earlier finding is really fixed: ${JSON.stringify(verdict.findings)}` : ''}\nOnly report what you confirmed by doing it. Don't report taste or things the brief leaves out on purpose. Put scratch scripts in ${dir}/tools/robot/out/. Stop the servers with \`node tools/stack.mjs down ${copy}\` when done.`, { label: `review ${p.brief} #${round + 1}`, phase: 'Review', model: 'opus', schema: VERDICT })
    if (!verdict || verdict.pass || verdict.briefIsWrong || round === 2) break
    round++
    log(`${p.brief}: ${verdict.findings.length} findings, fix round ${round}`)
    const fixed = await agent(`You are the coder. ${base}\nThe piece ${brief} was reviewed. Fix every serious and medium finding, and the small ones that are quick: ${JSON.stringify(verdict.findings)}${extra}\nReproduce each one first; fix the cause, not the symptom, and look for the same mistake elsewhere in this piece. If a finding is wrong, prove it and say so under notDone. Extend the piece's check so each fixed bug would be caught again. Run "Prove it" and \`bash tools/check.sh\`, commit (no AI credit line), stop your servers.`, { label: `fix ${p.brief} #${round}`, phase: 'Fix', model: 'sonnet', schema: REPORT })
    if (fixed) report = { ...fixed, asks: [...report.asks, ...fixed.asks] }
  }
  const state = verdict?.pass ? 'passed' : verdict?.briefIsWrong ? 'brief wrong' : verdict ? 'failed two rounds' : 'reviewer died'
  out.push({ brief: p.brief, state, rounds: round, report, verdict })
  log(`${p.brief}: ${state}`)
  if (state !== 'passed') break
}
return out
