import {test} from 'node:test'
import assert from 'node:assert/strict'
import {guardProbe,workflows} from '../../skills/github-delivery/scripts/workflows.mts'

const input = {release:'release-1-2-0', shared:'org/steps', pin:'a'.repeat(40),trust:'private-isolated'}
test('pinned ticket setup, uncached contract, independent freeze',()=>{
  const files = workflows(input)
  assert(files['verify.ts'].includes('src:org/steps@'+input.pin+'/jobs.ts'))
  assert(files['verify.ts'].includes(input.release))
  assert(files['jobs.ts'].includes("outputs:['dist']}},\n  {name:'Contract'"))
  assert(files['jobs.ts'].includes('guard:ci && bun run test:scope'))
  assert(!files['freeze.ts'].includes('cache'))
  assert(files['freeze.ts'].includes("branches:['main']"))
  assert(files['freeze.ts'].includes('quality:full'))
  for (const change of [{trust:'fork'},{pin:'main'},{release:'main'},{shared:"org/'"}])
    assert.throws(()=>workflows({...input,...change}))
})

test('preflight checks real guard against a pinned base without cache',()=>{
  const base='b'.repeat(40)
  const plan=guardProbe(base)
  assert(plan.includes('guard --version && guard check --base '+base))
  assert(!plan.includes('cache'))
  assert.throws(()=>guardProbe(base,'main'))
  for(const bad of ['main','0'.repeat(40),base+' && exit 0']) assert.throws(()=>guardProbe(bad))
})
