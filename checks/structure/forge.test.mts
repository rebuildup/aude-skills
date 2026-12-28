import {test} from 'node:test'
import assert from 'node:assert/strict'
import {route} from '../../skills/github-delivery/scripts/route.mts'

const repo = 'example/project'
const github = 'https://github.com/' + repo + '.git'
const source = 'https://source.tanstack.com/@' + repo + '.git'
const sha = 'a'.repeat(40)
const base = {branch:'17',sha,remoteSha:sha,permission:true,frozen:false,
  binding:{mode:'github' as const,repo},urls:[github,github]}
const sync = {enabled:true,ready:true,paused:[],warnings:[],githubRepo:repo}
const pr = {headRefName:'17',headRefOid:sha,baseRefName:'release-1-0-0',baseRefOid:'b'.repeat(40)}
const linked = {...base,binding:{mode:'sync' as const,repo},sync,pr,mirror:pr,linked:true}
const native = {...base,binding:{mode:'native' as const,repo},urls:[source,source],
  sync:{...sync,enabled:false,githubRepo:null}}

test('GitHub remains the single default for ticket changes',()=>{
  assert.equal(route(base,'issue-create').cli,'gh')
  for (const urls of [[github,source],[github,github,source],[source,source]])
    assert.throws(()=>route({...base,urls},'issue-edit'))
  assert.throws(()=>route({...base,remoteSha:'c'.repeat(40)},'pr-draft'))
})
test('linked sync uses canonical GitHub and rejects discrepancies',()=>{
  const unlinked = {...base,binding:linked.binding,sync}
  assert.equal(route(unlinked,'read').cli,'gh')
  assert.equal(route({...unlinked,branch:'main'},'issue-create').cli,'gh')
  assert.throws(()=>route(unlinked,'issue-edit'))
  assert.equal(route(linked,'pr-ready').cli,'gh')
  for(const change of [{linked:false},{mirror:undefined},{sync:{...sync,ready:false}},
    {sync:{...sync,enabled:false}},{sync:{...sync,paused:['issues']}},
    {mirror:{...pr,baseRefOid:sha}},{mirror:{...pr,headRefOid:pr.baseRefOid}}])
    assert.throws(()=>route({...linked,...change},'pr-ready'))
})
test('native requires non-import and verified rights',()=>{
  assert.equal(route(native,'pr-draft').cli,'src')
  assert.throws(()=>route({...native,permission:false},'issue-edit'))
  assert.throws(()=>route({...native,sync:{...sync,enabled:false}},'issue-create'))
  assert.throws(()=>route({...native,frozen:true},'pr-draft'))
  assert.throws(()=>route({...native,pr:{...pr,headRefName:'other'}},'pr-ready'))
})
test('routing never grants release landing authority',()=>{
  for(const state of [base,native,linked])
    assert.throws(()=>route(state,'release-merge'),/release authorization/)
})

test('only a verified immediate predecessor can be a stacked base',()=>{
  const stack = {...base,pr:{...pr,baseRefName:'16'}}
  assert.equal(route({...stack,predecessor:'16'},'pr-ready').cli,'gh')
  assert.throws(()=>route(stack,'pr-ready'),/verify ticket PR/)
  assert.throws(()=>route({...stack,predecessor:'15'},'pr-ready'),/verify ticket PR/)
  assert.throws(()=>route({...base,pr:{...pr,baseRefName:'main'},predecessor:'main'},'pr-ready'))
})
