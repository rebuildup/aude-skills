import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

type Ref = {repo:string, branch:string, base:string, baseOid:string, head:string}
type Lane = Ref & {
  predecessor:string|null, mergeable:boolean, writer:'none'|'worker'|'factory'|'sync'|'queue',
  checks:string, reviewed:Ref, tested:Ref, required:boolean, upToDate:boolean, reviewFence:boolean
}
type Part = Ref & {allowed:boolean, state:'open'|'merged', parents?:string[], mergeOid?:string, tip:string}
type Plan = {mode:'native', frozen:boolean, release:string} & (
  {kind:'stack', lanes:Lane[]} |
  {kind:'pair', members:string[], parts:Part[], tested:Ref[], result:string}
)
const oid = (s:string) => typeof s === 'string' && !/^0+$/.test(s) && /^[a-f0-9]{40}$/.test(s)
const equal = (a:Ref,b:Ref) => a.repo === b?.repo && a.branch === b.branch &&
  a.base === b.base && a.baseOid === b.baseOid && a.head === b.head
function validate(ref:Ref) {
  assert(typeof ref.repo === 'string' && /^[\w-]+\/[\w.-]+$/.test(ref.repo) &&
    typeof ref.branch === 'string' && /^[1-9]\d*$/.test(ref.branch) &&
    oid(ref.head) && oid(ref.baseOid), 'ticket identity required')
}

// Advisory read-back only. The caller separately verifies route, session and authorization.
export function coordinate(p:Plan) {
  assert(p.mode === 'native' && p.frozen === false &&
    typeof p.release === 'string' && /^release-\d+-\d+-\d+$/.test(p.release), 'release fence')
  if (p.kind === 'stack') {
    const seen = new Set<string>()
    assert(p.lanes.length)
    return p.lanes.map((lane,i) => {
      validate(lane)
      const prev = p.lanes[i-1]
      assert(lane.repo === p.lanes[0].repo && !seen.has(lane.branch) &&
        lane.predecessor === (prev?.branch ?? null), 'dependency mismatch')
      seen.add(lane.branch)
      if (lane.writer !== 'none') return 'wait-owner'
      if (lane.base !== (prev?.branch ?? p.release) ||
        (prev && lane.baseOid !== prev.head)) return 'reconcile'
      if (lane.mergeable !== true) return 'resolve'
      if (!equal(lane,lane.reviewed) || !equal(lane,lane.tested)) return 'refresh'
      if (lane.checks !== 'success') return 'blocked'
      if (prev) return 'wait-predecessor'
      return lane.required === true && lane.upToDate === true && lane.reviewFence === true ? 'queue-candidate' : 'manual-only'
    })
  }
  assert(p.kind === 'pair' && p.members.length >= 2 &&
    new Set(p.members).size === p.members.length &&
    p.parts.length === p.members.length && p.tested.length === p.parts.length, 'incomplete pair')
  const pending:string[] = []
  for (const [i,part] of p.parts.entries()) {
    validate(part)
    assert(part.repo === p.members[i] && part.base === p.release && part.allowed === true &&
      equal(part,p.tested[i]) && p.result === 'success', 'member gate')
    if (part.state === 'merged') {
      assert(oid(part.mergeOid!) && part.tip === part.mergeOid, 'verify merged tip')
      assert.deepEqual(part.parents,[part.baseOid,part.head], 'unexpected parents')
    } else {
      assert(part.state === 'open' && part.tip === part.baseOid, 'stale member')
      pending.push(part.repo)
    }
  }
  return {action:!pending.length ? 'reconciled' :
    pending.length === p.parts.length ? 'human-merge' : 'human-retry', pending}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(coordinate(JSON.parse(readFileSync(0,'utf8')))))
