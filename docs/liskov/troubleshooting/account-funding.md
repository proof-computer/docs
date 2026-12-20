---
title: Sign-in, organization, and funding
description: Resolve GitHub session, organization selection, invitation, plan, and Service Credit problems safely.
---

# Sign-in, organization, and funding

## Signing in opened a new, empty account

Sign-ups are open, so signing in with an identity Liskov has not seen before
creates a new account. If you expected organizations you already have, you
probably signed in a different way from before.

- Sign out, then sign in with the same identity the account was created with:
  the GitHub account, or the email address.
- GitHub and an email link are **separate** accounts. Liskov cannot join them.
- If someone invited you to their organization, open the link in the **most
  recent** invitation email. Each invitation replaces the one before it, and
  only the person it was sent to can accept it.

## GitHub sign-in does not complete

1. Confirm you are signing into the intended GitHub account.
2. Allow pop-ups or use the CLI's `--no-browser` verification URL.
3. Complete the displayed verification before its timeout.
4. Run `proof liskov whoami` rather than repeating login blindly.

If the token is expired or belongs to the wrong account, run
`proof liskov logout`, then start one new login. Never share the verification
code or session file.

## Organization is missing or wrong

```bash
proof liskov organization list
proof liskov whoami --organization ORGANIZATION_ID_OR_SLUG
proof liskov organization use ORGANIZATION_ID_OR_SLUG
proof liskov whoami
```

An invitation must be accepted by the invited GitHub identity. A pending,
expired, revoked, or already-used invitation cannot grant access. Ask an admin
to inspect Team; do not forward a private invitation link.

Switching does not move Applications. If an Application is absent, verify both
organization ID and Application UID before creating another.

Use `--organization` when you need a different membership for only one
command; use `organization use` only when you intend to change the session
default. If `LISKOV_ORGANIZATION` is set in your shell, it applies below an
explicit flag and above the session default.

## Organization selector is rejected

- `LISKOV_ORGANIZATION_SELECTOR_INVALID` or
  `invalid_organization_selector`: remove surrounding-only whitespace and use
  a non-empty exact ID or slug no longer than 255 UTF-8 bytes.
- `not_a_member`: run `organization list`, confirm the invitation is accepted
  and active, and copy the exact case-sensitive ID or slug. Do not guess or
  create a replacement Application.
- An unauthorized session error: run ordinary `whoami`. If that also fails,
  log in again. Never print or paste the stored token while diagnosing it.

Use `whoami --organization SELECTOR --json` to compare
`organizationContext.effective` with `organizationContext.sessionDefault`.
The command override must not change the latter.

## A plan or funding control is unavailable

Only an organization **Admin** can change the plan or add funds. If you are an
admin and the control is still disabled, contact support with the organization
ID and UTC time.

## Checkout reports a temporary pause

`checkout_admission_disabled` means new card Checkout is paused. The request
did not create a new payment Session. Previously paid purchases continue to be
verified; check the selected organization's ledger before attempting another
purchase. Existing Service Credits remain usable within normal spending limits.
If a paid purchase is missing, contact support with the organization ID, UTC
time and receipt reference. Never send card details, credentials or payment links.

`stripe_not_configured`, `public_base_url_not_configured`, or
`stripe_webhook_not_configured` mean payment configuration is unavailable.
Use existing Service Credits or contact support.

## A subscription request reports a conflict

`subscription_intent_conflict` means the request key already identifies a
subscription action with different plan, interval, cancellation, or trial
inputs. The conflicting request is refused before a provider mutation.
Do not change the inputs under that key or create another request to work
around an uncertain payment. Contact support with the organization ID, UTC
time, and error code; do not include payment links or credentials.

An unknown action reports `subscription_action_invalid`; an unsupported
interval reports `subscription_interval_invalid`.

## Subscription change has an uncertain outcome

`subscription_outcome_uncertain` means Liskov could not confirm the result of
that subscription request. The provider may have applied it; this is not a
confirmation that a payment was declined or canceled.

Refresh the subscription status. If it remains uncertain, contact support with
the organization ID, request key and UTC time. Do not start another payment or
trial, or use a new request key, to work around the uncertainty. A trial remains
spent even when its provider result is uncertain. Never share payment links or
credentials with the report.

## Subscription change is waiting or paused

`subscription_command_in_progress` means the same request is already being
processed. Refresh its status instead of starting another request.

`subscription_command_blocked` means an earlier subscription request for the
organization still has an unresolved outcome. A different request key does not
bypass that wait. `subscription_payment_action_pending` means an earlier request
still needs payment or payment authentication. An organization billing admin can use **Continue payment** when it appears in
the account's subscription section. This retrieves the existing request's payment
link; opening it does not start another subscription request. A trial's payment
action remains accessible only to the person who started that trial.

If the link is pending, refresh the subscription status. If it has expired or is
unavailable, contact support with the organization and request reference. Do not
create a new subscription request to recover a link. Recovery links are available
for at most 24 hours from capture, and may expire sooner at the provider. Never
share the link.

`subscription_mutations_paused` or `subscription_writer_fenced` means subscription
changes are temporarily unavailable. Status reads remain available. A paused
request does not start a new trial; an already admitted trial stays spent.

`subscription_command_rejected` is a recorded refusal. Repeating its key does
not issue another provider request. Contact support with the organization ID,
request key, UTC time, and error code before attempting another change.

## Service Credit reads disagree

1. Confirm the active organization ID in the Console and CLI.
2. Refresh the authoritative Service Credit and transaction reads.
3. Compare exact available, reserved, and used values rather than rounded
   browser values.
4. Match reservations to the Application or deployment that owns them.

```bash
proof liskov organization service-credits ORGANIZATION_ID --json
proof liskov organization billing transactions ORGANIZATION_ID --limit 25 --json
```

If the reads still disagree, contact support with the organization ID, UTC
timestamp, expected record, and redacted CLI output. Never send a card number,
security code, session token, or a screenshot containing them.

## Available credit is below the displayed balance

Check **Reserved**. Available credit excludes active holds. Match each reserve
to a deployment or financial review. Do not infer a ledger error by subtracting
rounded browser values; use transactions.
