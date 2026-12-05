# Execution placement

| Symptom | First check |
| --- | --- |
| Heavy build or benchmark pushed a device under its operating margin | Free space and generation rate on the candidate device |
| Work scheduled on a device that cannot hold it | Required capabilities and observed capacity |
| Two devices counted as independent compute | Physical host group |
| Job failed only on the selected device | Required OS, GUI, hardware or data location |

Choosing **where** an attempt runs is a separate decision from what the attempt does. Reachability is a transport fact, not permission to execute.

## Decision order

**Apply / forbid:** Decide in this order. A later stage never overrides a failed earlier stage. No blanket "use the fastest machine" rule.

1. **Hard requirements** - target OS, architecture and tool version; GUI, real hardware or device; data location; access rights and permitted network or secrets; sandbox and isolation; risk; identity and SHA pinning.
2. **Observed capacity** - CPU, memory, disk, IO, bandwidth; current other work, thermal and power state; installed tooling; connection state; singleton GUI and port leases. **Unobserved is not free.** Probe when the decision needs it.
3. **Soft optimization** - data transfer and preparation cost, wall time, interference with interactive work, agent and provider quota, review and reclamation cost, measured performance.
4. **Explicit outcome** - when the target does not qualify, state one of: alternative candidate, wait, or blocked. Never continue an existing mutable attempt on another host without an explicit decision.

**Check:** Read the capacity and margin contract of each candidate device from its own instrument (for example `res` on that device). Record the source of every number. A margin is a contract on the device side, not a knob to relax: bring the device above it instead of lowering the threshold.

**Act:** Attach the placement decision to the attempt evidence. Keep the identity and SHA of the attempt fixed while the execution location changes. Move the work, the session or the artifact deliberately; do not fork the same mutable attempt in two places.

**Verify / cost:** Recheck the selected device's capacity and load and the collected evidence afterwards. Cost of moving is data transfer, rebuild and lost context; compare it against the capacity pressure that caused the move.

## Physical host group

**Apply / forbid:** Windows native and its WSL2 guest share the same physical CPU, RAM, GPU, SSD and power and thermal budget even though the execution OS differs. Do not count them as two independent compute resources. A separate physical machine can be a real relief target.

**Check:** Identify the physical host group before comparing capacities across devices.

**Act:** When both a Windows host and its WSL guest are candidates, subtract the shared budget once.

**Verify / cost:** Confirm the shared budget is accounted once in the comparison and in the evidence.

## Capacity and margin

**Apply / forbid:** Each device defines its own operating margin for safe continued development (for example the device margin table in pc-setup ADR-0035). Free space is read together with the generation rate: 50 GiB free against 30 GiB per day is two days of headroom, not a margin.

**Check:** Free space and generation rate of the candidate device, plus the work already queued there. Compare against that device's margin **plus the capacity the job itself will consume**; a device that is above its margin today can still be below it after the build writes its output.

**Act:** A device below its margin is not a candidate for new heavy work, and a device whose margin does not survive the job's own consumption is not a candidate either. Free capacity or move the work; do not schedule onto it and do not report the device as healthy because its threshold has not been reached.

**Verify / cost:** Recheck the same volume and the same scope after the change.

## Moving work to another device

**Apply / forbid:** Reachability through an existing transport (Herdr, SSH) is the means, not the authority. Do not take over another session's node, port, GUI singleton, worktree or cache. Moving a **mutating** attempt to another host starts a new execution generation: the previous generation keeps its write authority on the old host unless fencing is applied, and stale writes or results from it would otherwise pass as current.

**Check:** Required capabilities on the target, observed capacity on the target, and the artifact identity that must survive the move. For a mutating attempt, decide the new generation and the fencing of the old one before the move.

**Act:** Measure, compare, move, collect, record. Mint a new generation (or apply the applicable fencing) when a mutating attempt changes host, so the old host's writes and results are rejected as belonging to a superseded generation. On mismatch, state the alternative, the wait or the block.

**Verify / cost:** The collected evidence names the device and environment that produced it.

## Placement record

Attach the decision to existing attempt or spawn evidence; match the shape the project already uses.

```yaml
task: <Issue / task>
attempt: <immutable attempt ID + generation if durable>
function: verify | implement | benchmark | render | review | ...
class: observational | mutable | durable
target: <logical device ID> + actual host / OS / user / instance / Herdr session
physical_host_group: <shared resource identity, e.g. a Windows host and its WSL guest>
required_capabilities: [...]
capacity_or_lease: <checked / held; limits>
artifact: <commit SHA / immutable digest>
route: <existing route resolved harness / provider; optional>
expected_evidence: [...]
fallback: explicit-only | queue | blocked
```

**Apply / forbid:** No new resident service, central scheduler, heartbeat or metrics database. Machine IPs, secrets and current tokens are not copied into the task record; connection definitions, project-local capability and risk policy, live capacity and lease state, and GitHub/SHA evidence keep their own owners.

**Check:** The record names the device, the physical host group, the observed capacity and the fallback.

**Act:** Record it once, with the attempt it belongs to.

**Verify / cost:** A reader can reconstruct the placement decision from the record and the observations it cites.

## Anti-cases

- Treating "reachable" as "allowed to execute".
- Counting a Windows host and its WSL guest as two independent compute resources.
- Occupying, replacing or discarding another actor's node, port, cache, worktree or terminal session.
- Assuming unobserved capacity or untested host capabilities.
- Using CLI success, CI green or an API response in place of real-device GUI evidence.
- Probing every known node continuously to keep a placement decision current.
- Continuing a mutable attempt on a second host without an explicit placement decision.
