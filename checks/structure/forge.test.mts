import {execFileSync} from 'node:child_process'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {inspect,route} from '../../skills/github-delivery/scripts/route.mts'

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
  assert.throws(()=>route({...base,pr,remoteSha:'c'.repeat(40)},'pr-draft'))
})
test('projection failure never disables GitHub, uncertain writes require reconciliation',()=>{
  for(const optional of [undefined,sync,{...sync,ready:false},{...sync,enabled:false},{...sync,paused:['issues']}]) {
    const state = {...base,binding:linked.binding,sync:optional,remoteSha:'',issue:{state:'OPEN',number:17}}
    for(const action of ['read','issue-create','issue-edit']) {
      const result = route(state,action)
      assert.equal(result.cli,'gh')
      assert.equal(result.authorized,false)
    }
    assert.throws(()=>route({...state,pendingWrite:true},'issue-edit'))
    assert.throws(()=>route({...state,itemOrigin:'native'},'issue-edit'))
  }
  assert.throws(()=>route(linked,'pr-ready'))
  assert.throws(()=>route(base,'pr-draft'))
})
test('native requires non-import and verified rights',()=>{
  assert.equal(route({...native,pr},'pr-draft').cli,'src')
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

test('CLI boundary separates canonical operations from projection health and unpublished refs',()=>{
  for (const mode of ['github','sync','native'] as const) {
    const url = mode === 'native' ? source : github
    const binding = JSON.stringify({mode,repo})
    const calls:string[] = []
    let published = ''
    let remoteBase = pr.baseRefOid
    let imported = false
    function cli(tool:string,...args:string[]) {
      const cmd = [tool,...args].join(' ')
      calls.push(cmd)
      if (tool === 'git') {
        if (args[0] === 'remote') return args.length === 1 ? 'origin' : url
        if (args[0] === 'ls-files') return '.config/forge.json'
        if (args[0] === 'show') return binding
        if (args[0] === 'rev-parse') return args[1] === '--show-prefix' ? '' : args[1] === 'HEAD' ? sha : '17'
        if (args[0] === 'ls-remote') {
          const ref = args.at(-1)
          if (ref === 'HEAD') return sha+'\tHEAD'
          if (!published) throw Error('branch not pushed')
          return (ref === 'refs/heads/17'?published:remoteBase)+'\t'+ref
        }
        if (['diff','ls-tree','check-ref-format'].includes(args[0])) return ''
      }
      assert.equal(tool,mode === 'native'?'src':'gh')
      assert(args.includes(tool==='src'?repo:'github.com/'+repo))
      const value = args[0] === 'repo' ? {nameWithOwner:repo,viewerPermission:'WRITE',objectFormat:'sha1',viewerCanAdminister:true} :
        args[0] === 'github-sync' ? {...native.sync,githubRepo:imported?repo:null} :
        args[0] === 'issue' ? {number:17,state:'OPEN'} : {...pr,number:21,state:'OPEN',['isCrossRepository']:false}
      const target = mode==='native' ? repo : 'github.com/'+repo
      const expected:Record<string,string[]> = {
        repo:['repo','view',target,'--json',mode==='native' ?
          'nameWithOwner,objectFormat,viewerCanAdminister':'nameWithOwner,viewerPermission'],
        issue:['issue','view','17','-R',target,'--json','number,state'],
        pr:['pr','view','21','-R',target,'--json','number,state,headRefName,headRefOid,baseRefName,baseRefOid,isCrossRepository'],
      }
      if (mode==='native') expected['github-sync']=['github-sync','status','-R',repo,
        '--json','enabled,githubRepo,ready,paused,warnings']
      assert(Object.hasOwn(expected,args[0]))
      return execFileSync(process.execPath,['-e',
        'const [expected,reply,...actual]=process.argv.slice(1);require("node:assert/strict").deepEqual(actual,JSON.parse(expected));process.stdout.write(reply)',
        JSON.stringify(expected[args[0]]),JSON.stringify(value),...args],{encoding:'utf8'})
    }
    const inspectWith = (action:string,data={})=>inspect(action,data,cli,()=>binding)
    for (published of ['',pr.baseRefOid]) {
      for (const action of ['read','issue-create','issue-edit'])
        assert.equal(inspectWith(action,{issue:17}).cli,mode==='native'?'src':'gh')
      assert.throws(()=>inspectWith('pr-ready',{pr:21,frozen:false}))
    }
    assert(calls.some(cmd=>cmd.includes('issue view 17 -R ') && cmd.endsWith('--json number,state')))
    assert.equal(calls.some(cmd=>cmd.startsWith('src ')),mode==='native')
    published = sha
    assert.throws(()=>inspectWith('pr-draft',{frozen:false}))
    const draft = {base:pr.baseRefName,baseSha:pr.baseRefOid,frozen:false}
    assert.equal(inspectWith('pr-draft',draft).authorized,false)
    assert.equal(inspectWith('pr-ready',{pr:21,frozen:false}).authorized,false)
    remoteBase = sha
    assert.throws(()=>inspectWith('pr-draft',draft))
    assert.throws(()=>inspectWith('pr-ready',{pr:21,frozen:false}))
    if (mode === 'native') {
      imported = true
      assert.throws(()=>inspectWith('read'))
    }
  }
})
test('session never falls back to numeric ticket',()=>{
  const state = {...native,session:'s',issue:{state:'OPEN',number:18},pr}
  assert.throws(()=>route(state,'pr-ready'))
  const branch = 'agent/s/18'
  assert.equal(route({...state,branch,pr:{...pr,headRefName:branch}},'pr-ready').cli,'src')
})
test('native predecessors bind the full branch and a different ticket and lease',()=>{
  const branch='agent/new/18'
  const state={...native,session:'new',issue:{state:'OPEN',number:18},branch}
  const ready=(baseRefName:string,predecessor=baseRefName)=>route({...state,predecessor,
    pr:{...pr,headRefName:branch,baseRefName}},'pr-ready')
  assert.equal(ready('agent/old/17').cli,'src')
  assert.equal(ready('17').cli,'src')
  for(const invalid of ['agent/old/18','18','agent/new/17','agent/old/017','agent/old/17/extra'])
    assert.throws(()=>ready(invalid))
  assert.throws(()=>ready('agent/old/17','17'))
  const predecessor='agent/old/16'
  assert.throws(()=>route({...base,predecessor,pr:{...pr,baseRefName:predecessor}},'pr-ready'))
})
