---
title: Set up Liskov
description: Sign in, create or join an organization, and add Service Credits.
---

# Set up Liskov

This setup establishes the identity and organization context that will own your
Application.

:::info Sign-ups are open
Anyone can create a Liskov account. You do not need an invitation: signing in
for the first time creates your account.
:::

## Before you begin

Liskov is available only for business use by people aged 18 or over. Do not
create an organization for personal, family, or household use. If you believe
your use is business use and need help, contact
[hello@proof.computer](mailto:hello@proof.computer).

You need a GitHub account or an email address you can open. To continue to a
deployment, your organization needs enough available Service Credits for its
displayed reserve. A new organization starts with no Service Credits.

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
- its plan; and
- USD Service Credits and billing records.

Use the organization switcher before launching if you belong to more than one
organization. Moving to another organization changes the resources and balance
you are viewing; it does not transfer an Application.

## 3. Add Service Credits

Open **Billing & funding** to read the available, reserved, and used Service
Credit amounts. An organization admin can
[add Service Credits](../organizations/service-credits.md#add-service-credits)
by card there.

Every organization starts on the Free plan. To raise its limits,
[change the plan](../organizations/change-plan.md).

## Verify

Before continuing, confirm that:

- the intended organization is active; and
- **Available** Service Credits are greater than zero.

A displayed **Reserved** amount is already held for in-progress work and is
not available for a new launch.

## Next

- [Deploy from GitHub](./github.md) with the checked Manifest V5 starter. You
  can build and validate it before the organization has credits.

If sign-in, organization, or balance state does not update, use
[Sign-in, organization, and funding](../troubleshooting/account-funding.md).
