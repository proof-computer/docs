---
title: Deployment waiting or needs action
description: Distinguish expected registration, processor, bootstrap, and runtime waits from a typed blocker and safe retry boundary.
---

# Deployment waiting or needs action

Start with posture. In the Console, open **Action Plan** in the organization
rail to see every decision you owe. From the CLI, read one Application:

```bash
proof liskov application status APPLICATION_ID
proof liskov application action-plan APPLICATION_ID --json
proof liskov application deployment status APPLICATION_ID --json
```

The CLI `action-plan` command returns that one Application's plan items. It is
not the organization Action Plan page.

## Normal waiting

| Evidence | Interpretation |
| --- | --- |
| Policy/deployment created, no submission yet | Liskov can still be preparing funding, configuration, or launch authority. |
| Submitted, no processor | Acurast market assignment is pending. |
| Processor assigned, no runtime contact | The job can still be fetching, starting, and bootstrapping. |
| Runtime configuring | Identity/configuration/secrets/logging are advancing. |
| Runtime ready, no Application output | Check the workload's own tick or external-service behavior. |

Use the displayed stage timestamps and expected boundaries. Do not resubmit a
normal wait.

## I published, but no new job started

In the Console, open the Manifest V5 Application's **Activity** tab and look
for **Policy update waiting**. The entry shows which job the update is waiting
behind (or its generation) and the expected time in UTC.

- With `update.timing: next_renewal`, the update waits for the next renewal
  window.
- If a continuous single-job Application has two consecutive jobs open, the
  update waits until the older job's scheduled end, even with
  `update.timing: immediate`.

Wait until the time shown, then check for the successor job. The two-job wait
lasts until the older job ends, even if you publish again. See
[Schedules and updates](../configure/schedules-updates.md#updates).

## A new release waits for its artifact to be fetchable

After you publish a new artifact for a Manifest V5 Application, you may see no
new job start. Acurast processors fetch the artifact through public IPFS
gateways, which can take time to serve a new artifact. Liskov waits to register
the job until one of those gateways can serve it. Liskov charges nothing for
that launch while it waits.

Run `proof liskov application policy explain APPLICATION_ID --json` and look
in the execution history for “No processor IPFS gateway could serve the
deployment script.”

Liskov retries automatically. Keep the current release in place while it
retries. If the wait lasts more than an hour, [contact support](./support.md).

## Degraded, but nothing is on the Action Plan

If an Application says **Liskov checking launch** or **Liskov checking
deployment**, it is **In progress** and Liskov owns the next step. It can also
show as **Degraded** because required capacity is not running. The Action
Plan stays empty for it because there is no decision for you to make.

1. Confirm the Application is **In progress**, not **Needs action**.
2. In **Applications**, open the **Current #N · slot** link under the State
   column. Compare it with **Last finished**: a closed #103 there does not
   mean the open #104 is finished.
3. On that execution, read its current state and next step. When it says
   reconciliation runs on Liskov's next pass, there is no customer step.
4. Check again later. Do not submit, retry, release, pause, or resume to hurry
   it, and do not publish the same artifact again. None of these confirms the
   earlier launch, and a new submission can reserve more Service Credits.

If the same current execution stays unchanged, go to [Escalate](#escalate).

## A release you already requested

On the Action Plan, a row showing **Release requested** and “Liskov applies it
on its next pass” means your release was received. It counts under **Release
requested**, not **Decisions owed**. Do not release it again. To verify
progress, open the job's execution and look for the next generation. If the
row stays unchanged, go to [Escalate](#escalate).

## Job identity or execution evidence is unavailable

**Job identity not reported** means Liskov cannot assign the retained execution
to a stable job. Inspect its recorded status, Acurast number, and window in
Coverage. Do not assume it belongs to the first job or retry solely to make the
identity appear.

**Evidence unavailable** and **Not reported** are different from a confirmed
absence. A missing processor identity does not prove that no processor took
the job, and an unreadable charge does not mean a zero charge. Check the latest
successful observation and use the support bundle if the read remains unavailable.

## Needs action

**Needs action** means the organization Action Plan holds a job for this
Application and is waiting for your decision. Open the Action Plan and find
that Hold. The Application's label names its cause: **Add funds** when Liskov
stopped at the authorised spend cap, or **Review application failure** for
signed runtime/application or delivery evidence. See
[Service Credits](../organizations/service-credits.md) for how funding works
today.

For the CLI plan item, read `conditionClass`, `disposition`, `nextAction`,
decision ID, and scoped identifiers. Correct the named prerequisite. Examples
include insufficient credits, missing configuration, unsupported policy, no
affordable processor, or stale handoff.

Only use Action Plan retry when it is explicitly offered:

```bash
proof liskov application action-plan retry APPLICATION_ID \
  --decision-id DECISION_ID \
  --reason "named blocker corrected" \
  --yes
```

Submit once, then verify a new activity event. Repeated retries can consume the
bounded launch budget or create more review work.

If `conditionClass` is `processorAtMatchCap`, Liskov excludes that processor
and tries the next eligible candidate within the retry budget. If it is
`authoringFault`, do not retry the same policy. Correct the reported schedule
pointer: use at least 60 seconds for `durationMs`, at most one hour for
`maxStartDelayMs`, and no start more than 24 hours ahead.

## Runtime failure after contact

The first public policy waits to scheduled end rather than automatically
registering a fresh job on runtime failure. A continuous job whose process
has ended does not wait for that scheduled end. That replacement is
release-gated. See
[When a job finishes before its window ends](../concepts/replacement-custody.md#when-a-job-finishes-before-its-window-ends-release-gated).

Check signed fatal/contact evidence,
external Acurast execution evidence, and scheduled end. A failure can remain
**In progress** and non-actionable while Liskov waits for honest terminal facts.

### Finalized chain failure and recovery availability

Native chain-failure recovery remains internal and release-gated. Continuous
recovery is the first delivery scope; once/interval recovery separately awaits
implementation and release under the original remaining run window design.

A finalized Acurast failure is placement evidence for the reported registration
and processor. Chain failure alone does not prove an application fault and
creates no customer Hold. Keep it distinct from a signed runtime failure,
never-contacted deployment, bootstrap stall, or serving silence after Ready.
Silence alone is not a finalized failure. An unavailable evidence read is not
proof of either success or absence.

The default **observe** behavior records evidence but buys nothing. An
authorized **canary** is limited to the exact Application, policy, stable job
member, occurrence, and failed deploy operation; an unmatched canary authorizes
no additional spend. No global activation is promised. Existing intent,
pacing, spend, placement, debug and application-failure Hold controls still
apply; an exact processor pin has no implicit fallback. See
[replacement custody](../concepts/replacement-custody.md#finalized-chain-failure-internal-release-gated)
for the accepted mode boundaries.

1. Inspect the current execution's evidence and the organization **Action
   Plan**. Act only on a decision it actually asks you to make.
2. When recovery is available and a successor is shown, verify output from the
   successor workload. Registration or a recovery label alone is not proof of
   a working application. A replacement can reserve more Service Credits.
3. Otherwise wait for the stated boundary, or collect the
   [support bundle](./support.md) and contact support if progress stays blocked.
   Repeated publishing, Run, or retry does not prove recovery.

A runtime that stopped responding during startup is a separate release-gated
case. The runtime was contacted and never became Ready, and Liskov replaces
it. A replacement that also stops responding is replaced again in the same
window. A streak counts replacements since the later of the member's last
successful start and the Application's latest publication. After three buys
in that streak, the next startup stall pauses automatic replacement. Each
replacement takes its own reserve for the rest of the window, up to the
per-job cap. Each streak can cost up to three extra registrations. A
publication can start another bounded streak. Each buy is subject to authored
spend ceilings and launch pacing, and shorter windows bound the cost of each
replacement. Activity says "Runtime has stopped responding during startup on
three attempts in a row — automatic replacement is paused until a runtime
starts successfully or the Application is published again." Coverage says
"Startup stalled three times; replacement paused" as an overlay. If Coverage
already says "Runtime contact lost", that label stays and the overlay does
not replace it. Publishing the Application again, or a runtime that starts
successfully, clears that pause. The recovery creates no customer Hold. See
[replacement custody](../concepts/replacement-custody.md#bootstrap-stall-in-retained-v5-jobs-release-gated).

## A job keeps being replaced

This case is release-gated. Do not rely on it for a customer Application yet.

Check whether the program exits by design. A task that is meant to finish
belongs on an interval or a once schedule. In a continuous schedule, keep the
process running. If the program is meant to keep running, check whether
startup fails. The limit sentence appears in Activity, and on
[When a job finishes before its window ends](../concepts/replacement-custody.md#when-a-job-finishes-before-its-window-ends-release-gated):
"The job has stopped on three attempts in a row. Automatic replacement is paused until a job stays up for an hour or the Application is published again."

## Execution report was not filed

If a managed row says **Not billed — no report filed**, the strict report
deadline is closed and the finalized scanner proved absence. The customer was
charged zero, the full reserve was released, the financial state is closed, and
no customer action is required. Do not retry it to clear a review: there is no
review amount.

If the deadline is still open, the scanner is unavailable or outside coverage,
the evidence conflicts, or a read failed, settlement remains deferred. Stronger
signed-fatal and disagreement states keep their own Action Plan treatment.

## Processor record is not found or redacted

The processor page is organization-gated. Confirm that the active organization
is the one whose deployment supplied the processor link. An unknown processor
and one this organization has never used intentionally share the same not-found
result.

Redaction bars mean the active plan does not include Enterprise register
intelligence. They do not hide your own deployment history, runtime contact,
placement eligibility, attestation, or chain-published hardware. If an
Enterprise page says register data was not reported, treat that as missing data
rather than an entitlement failure. See
[Inspect a processor your organization used](../operate/processors.md).

## A newly registered processor is not selected

Acurast's warmup period keeps a new processor out of public matching. To use
one you know, author its exact Acurast address in
`placement.processorSelection.processorIds`; direct assignment can work
during `WarmupUntil`. Check the Application's deployment status and the named
placement reason if it still waits. Naming that processor does not bypass
attestation, version, heartbeat, schedule, runtime compatibility, or funding
checks. The Console processor record appears only after your organization has
deployed to that processor, so a missing processor page is not a registration
diagnostic.

## The exact list has no eligible processor

`processorIds` is an allowed pool. How many ids you list is separate from
`deployment.jobs`. One job may name several processors, and a longer list
stays valid. Putting an id first, or reordering the list, does not tell
Liskov which processor to prefer.

:::caution Release-gated

Using a later eligible processor when an earlier one fails is release-gated.
Do not rely on that recovery until it is released. The
[Manifest V5 reference](../reference/manifest-v5.md#placement) states the
accepted pool behavior.

:::

When it is released, freshness and the other hard gates still apply to every
id. A stale heartbeat, missing evidence, or a failed capacity minimum removes
that processor and leaves the later ids available. With one job and three
allowed processors, a stale first processor and a second processor that fails
attestation, version, schedule, or price can still place the job on the third
when the third is eligible. If no listed processor is eligible, Liskov does
not fall back to the open market and does not admit a job on a processor
outside the list. Correct the named gate, or add an eligible processor to the
list, then publish the change you intend. Reordering the same ids does not
repair a pool that has no eligible processor.

A job that has already been admitted keeps its selected processor. Changing
the list order, or adding a cheaper id, does not move that job. The next
choice is made when a renewal or a permitted recovery admits a new occurrence.

## Intended capacity is not running

Coverage can show pending launch, unknown submission, or overdue required work
while posture is still **In progress**. That strip is not a second Action Plan.
See [Intended capacity versus remaining charges](./execution-coverage.md)
before retrying.

## Escalate

If the same condition remains past its documented observation window, collect
the [support bundle](./support.md). Do not use source-visible platform repair
commands or ask an administrator to declare ambiguous evidence successful.
