import {test} from 'node:test'
import assert from 'node:assert/strict'
import {jobs,workflows,guardProbe} from '../../skills/github-delivery/scripts/workflows.mts'

const input={release:'release-1-2-0',shared:'org/steps',pin:'a'.repeat(40),trust:'private-isolated'}
test('pin scoped and complete jobs, verify tools and index before uncached contract',()=>{
  const files=workflows(input)
  for(const file of Object.values(files)) assert(file.includes('src:org/steps@'+input.pin+'/jobs.ts'))
  assert(files['verify.ts'].includes(input.release))
  assert(files['freeze.ts'].includes("branches:['main']"))
  const k={tools:'org/tools',rev:input.pin,binary:'1'.repeat(64),catalog:'2'.repeat(64),archive:'3'.repeat(64)}
  const producer=jobs(k,'price.test.ts')
  for(const value of [k.catalog,k.binary,k.rev,k.archive,'sha256sum','git write-tree','guard check --base',
    'bun test ./price.test.ts','bun test && node smoke.mjs','AG-CI-004']) assert(producer.includes(value))
  assert(!producer.includes('cache":'))
  for(const change of [{trust:'fork'},{pin:'main'},{release:'main'},{shared:"org/'"}])
    assert.throws(()=>workflows({...input,...change}))
  for(const change of [{rev:'main'},{binary:''},{catalog:'path'},{tools:'other'}])
    assert.throws(()=>jobs({...k,...change},'price.test.ts'))
  assert.throws(()=>jobs(k,'x.test.ts && exit 0'))
})
test('preflight checks real guard against a pinned base without cache',()=>{
  const base='b'.repeat(40)
  const plan=guardProbe(base)
  assert(plan.includes('guard --version && guard check --base '+base))
  assert(!plan.includes('cache'))
  assert.throws(()=>guardProbe(base,'main'))
  for(const bad of ['main','0'.repeat(40),base+' && exit 0']) assert.throws(()=>guardProbe(bad))
})
