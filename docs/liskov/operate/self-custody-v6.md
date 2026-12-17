---
draft: true
title: Self-custody spend on V6
description: Prepared text for ACU spend, your self-custody signer, an ambiguous signing outcome, and self-custody spend. Not a released customer path.
---

# Self-custody spend on V6

:::danger[Not released]

Self-custody spend is not released. Nothing on this page is a path you can follow.
The released V6 journey uses Service Credits.

:::

The wording below is the prepared self-custody text. Links between its sections stay on this page. The journey description named this path for ACU spend, your self-custody signer. The troubleshooting description named an ambiguous signing outcome. The manifest description ended with the words and self-custody spend.

Optionally, your own ACU account pays the chain through a signer you hold.

3. for ACU spend only, pair your self-custody signer;

- for ACU spend, an ACU account you control, a configured self-custody signer
  with that account's key, and an organization with the `custody_signer`
  entitlement.

- `deployment.spend.unit`, either `service_credit_micros` or `acu_planck`.

- `deployment.spend.unit: acu_planck`, beside V5's Service Credits.

The signer commit is in tag `v0.3.1`. The other commits are in no release tag.

| Piece | Merged source | Released artifact |
| --- | --- | --- |
| Self-custody signer `liskov-self-custody-signer` | `90193c0a33d726482ab91d84f18c66211048f9e7`. The crate version is `0.3.1`; tag `v0.3.1` contains this commit | Pinned when V6 is released |

| `unit` | Who pays |
| --- | --- |
| `acu_planck` | Self-custody: the organization's own ACU pays the chain, through its own paired signer |

| Symptom | Where to read it |
| --- | --- |
| A sign request has no legible outcome | `proof liskov application signer`, or the Application's **Spend** section |
| Jobs are waiting on a replaced or lost signer key | `proof liskov application signer`, or **Spend** → **Waiting to close** |

## 4. Pair your self-custody signer (ACU spend only)

Skip this step when `deployment.spend.unit` is `service_credit_micros`:
Service Credits pay, as in V5.

With `deployment.spend.unit: acu_planck`, your own ACU account pays the chain
through your own paired self-custody signer. ACU spend is never Service
Credits, and Liskov never falls back to paying for you.

Issue a pairing token for your Application:

```bash
proof liskov application signer pair APPLICATION_ID
```

The CLI prints the token's expiry and a `Run signer` line starting with
`liskov-self-custody-signer`. Run that line on the host that holds your
signer's keystore, with your signer configuration and spend limits, before the
token expires. Keep the token private. Pairing connects the signer to the
Application and spends nothing. If pairing returns
`self_custody_plan_required` (HTTP 403), check that the selected organization
has the `custody_signer` entitlement.

Read the signer's standing and check that its bound address is your account's
address and that **Standing** says `online`:

```bash
proof liskov application signer APPLICATION_ID
```

The readback names the policy the signer is paired against, each signer's
liveness and reported version, open sign requests, terminal counts, dispatch
lag and the last signature.

The `version` column can show `(update recommended)`, `(update required)` or
`(unknown)` after the version. The `Signer version: minimum` line gives the
supported minimum and adds `required from` with the date when one is set.
An outdated signer can keep signing. A signer below the minimum lacks a fix
the minimum carries. Releases before `v0.3.0` also stop signing at an
Acurast runtime upgrade until restarted.

**Standing** is the first of these that applies:

- `unpaired`, when no signer is paired;
- `offline (disconnected)`, when a paired signer is not online and not connected;
- `offline (connected, heartbeat N ms ago; online after M ms of silence is not assumed)`, when a paired signer is connected but not online;
- `signer protocol N is below 2`;
- `N sent request(s) with no legible outcome`;
- `N request(s) waiting … ms for a signer`;
- `online`.

To replace the signer, run the same pairing command and start the new signer.
Each job keeps the signer that registered it. A replaced signer can reconnect
to sign deregistrations for those jobs. Keep its key and configuration until
its jobs finish. If that key is gone, the affected jobs are unreclaimable.
The readback lists connected **Replaced signers** and shows deregistration
holds for jobs waiting on a registering signer. See
[what to do if a key is lost or replaced](#a-signer-key-is-lost-or-replaced).

To remove the current signer, confirm removal:

```bash
proof liskov application signer unpair APPLICATION_ID --yes
```

Unpair is refused while sign requests are open. Use the request IDs in the
refusal to check their standing and retry unpair when they finish. After
removal, read the signer again to confirm **Standing** is `unpaired`. The
registering signers are still needed to deregister their existing jobs.

When the server reports funding, the CLI's **Observed funding** shows admitted
launches, open reserves, settled launches and the settled amount in ACU and
planck, **Closed, amount unknown** with its count and reasons, and unresolved
holds. It identifies retired signers to reconnect when their addresses are
known. If there has been no customer-funded execution, the CLI prints
`Observed funding: not reported (no_customer_funded_execution).` Add `--json`
for the unchanged response from
`GET /api/applications/:applicationId/custody/signer`.

In the Console, open the Application's **Spend** section (`/apps/<ref>/spend`).
**Observed spend** shows **Launches paid by your signer**, **Settled**,
**Still reserved**, **Closed, cost not known** with reasons, and **Waiting to
close**. The settled amount covers launch rewards in ACU. Your policy's
declared ACU caps appear under **Limits**. When the read reports
`no_customer_funded_execution`, the Console says **Nothing paid yet**.

**Closed, amount unknown** means the obligation is closed and Liskov could
not prove the amount. It is excluded from unresolved holds. If a
deregistration request expires before reaching a signer, Liskov can ask
again with the same request ID after checking that the registration still
exists on chain. Ambiguous requests and requests rejected by the signer
stay held.

The merged signer daemon is `liskov-self-custody-signer` `0.3.1` at
`90193c0a33d726482ab91d84f18c66211048f9e7`. Tag `v0.3.1` contains that
commit. A released signer artifact is pinned when V6 is released.

## A signing outcome is ambiguous

With `deployment.spend.unit: acu_planck`, Liskov sends sign requests to your
self-custody signer. An **ambiguous** request is one your signer was sent and
whose outcome Liskov cannot read: it does not know whether the request was
signed.

Read it:

```bash
proof liskov application signer APPLICATION_ID
```

The **Counts** line shows `ambiguous` with the number of such requests, and
**Standing** reads as sent requests with no legible outcome. The Application's
**Spend** section in the Console (`/apps/<ref>/spend`) shows the same standing.

When the server reports funding, the CLI's **Observed funding** shows
admitted launches, open reserves, settled launches and the settled amount in
ACU and planck, **Closed, amount unknown** with its count and reasons, and
unresolved holds. The Console's **Observed spend** shows **Launches paid by
your signer**, **Settled**, **Still reserved**, **Closed, cost not known** with
reasons, and **Waiting to close**. If the server reports
`no_customer_funded_execution`, the CLI says funding was not reported and
the Console says **Nothing paid yet**. Add `--json` to read the server body.

**Closed, amount unknown** means the obligation is closed and Liskov could
not prove the amount. An ambiguous signing outcome stays held. A
deregistration request that expires before a signer receives it can be asked
again under the same request ID after Liskov confirms the registration still
exists on chain.

Check your signer's records, then collect a [support bundle](../troubleshooting/support.md)
with the Application, the operation ID from the readback, and your signer's
address.

## A signer key is lost or replaced

Pair a new key using the [signer pairing procedure](#4-pair-your-self-custody-signer-acu-spend-only).
Each existing job still needs its registering signer to sign its
deregistration. If you have that key, reconnect the old signer using its
existing configuration and binding. Read the Application's signer standing
again to check whether it appears under **Replaced signers**.

If the key is lost, those jobs are unreclaimable. Look under
**Deregistration holds** and **Retired signers to reconnect** in the CLI
readback, or **Waiting to close** in the Console's **Spend** section. When
Liskov knows the registering address, it identifies the signer required.
Contact [support](../troubleshooting/support.md) with the Application, the held launches
and the registering address if visible.
