---
title: Set up Liskov
description: Sign in with GitHub, select an organization, and read its existing Service Credit state.
---

# Set up Liskov

This setup establishes the identity and organization context that will own your
Application.

:::info Sign-ups are open
Anyone can create a Liskov account. You do not need an invitation: signing in
for the first time creates your account.
:::

:::caution Release boundary
Plan selection, terms acceptance, Stripe checkout, and issuance of new USD
Service Credits are release-gated. A paid plan is not usable merely because a
plan id was written; it becomes usable only after reconciled Stripe/Autumn
payment state. Production paid billing is switched on but still in acceptance,
not supported customer behavior. Marketplace and Uptime
Prober are also limited to internal first-party engineering acceptance. This
page does not provide a customer funding or Marketplace launch path.
:::

## Before you begin

Liskov is available only for business use by people aged 18 or over. Do not
create an organization for personal, family, or household use. If you believe
your use is business use and need help, contact
[hello@proof.computer](mailto:hello@proof.computer).

You need a GitHub account or an email address you can open. To continue to a
deployment, your organization must be eligible for the requested capability and
have enough available Service Credits for its displayed reserve. A new
organization starts with no Service Credits.

## 1. Sign in

Open the [Liskov Console](https://console.liskov.proof.computer). If someone
invited you to their organization, open the link in your invitation email
instead.

Choose **Continue with GitHub**, or ask for an email sign-in link.
Review the GitHub authorization and return to Liskov. If you asked for an email
link, open it and choose **Sign in**. Each link works once, so ask for a new one
if it says it can't be used.

If you do not already have an account, this first sign-in creates one. GitHub
and an email link create **separate** accounts, so use the same one each time.

Liskov uses this identity for your session and, when you bring a repository,
to verify repository access. It does not make every repository visible to
other members of an organization.

## 2. Create or join an organization

Choose an existing organization if you have been invited. Otherwise, create
one with a clear business name. Enter the two-letter code for the country where
the business is established, then affirm the separate **Business use only**
statement. That statement confirms business purpose, that you are at least 18,
and that you have authority to create the Workspace for the named organization.
It is not the Terms checkbox and is not pre-selected.

The organization owns:

- Applications and their evidence;
- members and roles;
- capability and commercial-readiness state; and
- USD Service Credits and billing records.

Use the organization switcher before launching if you belong to more than one
organization. Moving to another organization changes the resources and balance
you are viewing; it does not transfer an Application.

## 3. Read Service Credit state

Open **Billing & funding** and read the available, reserved, and used Service
Credit amounts. These reads are supported; the presence of checkout or plan
controls does not make those mutations available.

Do not submit payment details or call an internal endpoint to add credit. If
the organization does not already have enough available Service Credits, stop
before publication or deployment.

## Verify

Before continuing, confirm that:

- the intended organization is active;
- the organization is eligible for the requested capability; and
- **Available** Service Credits are greater than zero.

A displayed **Reserved** amount is already held for in-progress work and is
not available for a new launch.

## Next

- [Deploy from GitHub](./github.md) with the checked Manifest V5 starter. You
  can build and validate it before the organization has credits; stop before
  publication if **Available** is not enough.

If sign-in, organization, or balance state does not update, use
[Sign-in, organization, and Service Credit reads](../troubleshooting/account-funding.md).
