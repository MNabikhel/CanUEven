export const meta = {
  name: 'wishes-round',
  description: 'Fresh helpers answer wishes as the model would; other helpers judge the apps',
  phases: [{ title: 'Make' }, { title: 'Judge' }],
}
const { dir, jobs, per } = args
const S = { type: 'object', required: ['apps'], properties: { apps: { type: 'array', items: { type: 'object', required: ['id', 'meant', 'drawn', 'first', 'keeps', 'touches', 'honest', 'good', 'faults', 'sentence'], properties: {
  id: { type: 'string' }, meant: { enum: ['yes', 'partly', 'no'] }, drawn: { enum: ['yes', 'partly', 'no'] }, first: { enum: ['yes', 'partly', 'no'] }, keeps: { enum: ['yes', 'partly', 'no', 'none'] }, touches: { enum: ['yes', 'partly', 'no'] }, honest: { enum: ['yes', 'no', 'none'] }, good: { type: 'boolean' },
  sentence: { type: 'string', description: 'one sentence: what it is and how it was to use' },
  faults: { type: 'array', items: { type: 'object', required: ['kind', 'severity', 'what'], properties: { kind: { type: 'string' }, severity: { enum: ['major', 'minor'] }, what: { type: 'string' } } } } } } } } }
const groups = []
for (const j of jobs) for (let i = 0; i < j.ids.length; i += per) groups.push({ ...j, ids: j.ids.slice(i, i + per) })
const res = await pipeline(groups,
  (g) => parallel(g.ids.map((id) => () => agent(`Read ${dir}/MAKER.md and do what it says. Request file: ${dir}/${g.round}/${id}/prompt-0.txt. Command: cd ${dir} && node run.mjs ${g.round} ${id}`, { label: `make:${g.round}:${id}`, phase: "Make", effort: "medium", ...(g.model ? { model: g.model } : {}) }))),
  (_, g) => agent(`Read ${dir}/JUDGE.md and do what it says. Work in ${dir} (cd there first). Round folder: ${g.round}. Wish ids: ${g.ids.join(', ')}. Answer with one entry for each id.`, { label: `judge:${g.round}:${g.ids[0]}`, phase: 'Judge', schema: S, effort: 'medium' }))
return res.map((r, i) => ({ round: groups[i].round, apps: r?.apps ?? [] }))