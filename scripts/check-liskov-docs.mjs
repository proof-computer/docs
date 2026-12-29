import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {dirname, extname, join, relative, resolve, sep} from 'node:path';
import releaseGatedIds from './liskov-release-gated-pages.json' with {type: 'json'};

const root = resolve(import.meta.dirname, '..');
const docsRoot = join(root, 'docs', 'liskov');
const baranRoot = join(root, 'docs', 'baran');
const sidebarPath = join(root, 'sidebarsLiskov.ts');
const manifestPath = join(root, 'examples', 'liskov-v1', 'application-manifest.json');
const workflowPath = join(root, 'examples', 'liskov-v1', 'liskov.yml');
const cliContractPath = join(root, 'fixtures', 'liskov-cli-contract.json');
const v5ReleaseContractPath = join(root, 'fixtures', 'liskov-v5-release-contract.json');
const v6CandidateContractPath = join(root, 'fixtures', 'liskov-v6-candidate-contract.json');
const executionConvergenceContractPath = join(root, 'fixtures', 'liskov-execution-convergence-contract.json');
const v5ManifestPath = join(root, 'fixtures', 'liskov-v5-retained-manifest.json');
const v5StarterRoot = join(root, 'examples', 'liskov-v1', 'retained-v5-starter');
const v5StarterManifestPath = join(v5StarterRoot, '.liskov', 'application-manifest.json');
const v5StarterWorkflowPath = join(v5StarterRoot, 'liskov.yml');
const errors = [];

const baseExpectedIds = [
  'index',
  'get-started/index',
  'get-started/choose-your-path',
  'get-started/set-up-liskov',
  'get-started/marketplace',
  'get-started/github',
  'get-started/first-deployment',
  'build/index',
  'build/workload-requirements',
  'build/runtime-sdk',
  'build/manifest-v4',
  'build/policy-skill',
  'build/github-actions',
  'build/artifacts-provenance',
  'build/validate-import-publish',
  'configure/index',
  'configure/variables',
  'configure/secrets',
  'configure/resources-networking',
  'configure/schedules-updates',
  'configure/processor-placement',
  'configure/logging-diagnostics',
  'configure/spend-limits',
  'operate/index',
  'operate/status-action-plan',
  'operate/deployments-jobs',
  'operate/processors',
  'operate/proof-chain',
  'operate/verify-job-keys',
  'operate/logs-activity',
  'operate/update',
  'operate/pause-resume',
  'operate/diagnose-retry',
  'operate/retire',
  'operate/integrations',
  'operate/runtime-ssh',
  'marketplace/index',
  'marketplace/options',
  'marketplace/uptime-prober',
  'marketplace/verify',
  'organizations/index',
  'organizations/teams',
  'organizations/roles',
  'organizations/change-plan',
  'organizations/service-credits',
  'organizations/charges',
  'organizations/network-costs-and-outcomes',
  'organizations/records-notifications',
  'concepts/index',
  'concepts/how-liskov-works',
  'concepts/domain-model',
  'concepts/replacement-custody',
  'concepts/trust-boundaries',
  'concepts/attestation',
  'concepts/costs-custody',
  'concepts/product-boundaries',
  'reference/index',
  'reference/cli',
  'reference/manifest-v4',
  'reference/runtime-sdk',
  'reference/capabilities',
  'reference/statuses-actions-errors',
  'reference/configuration-precedence',
  'reference/schema-endpoints',
  'reference/glossary',
  'reference/component-licences',
  // Draft, not in force; published for counsel ahead of any outside pull request (ADR-0170 §4, BKLG-20260925-is9m).
  'reference/contributor-licence-agreement',
  'troubleshooting/index',
  'troubleshooting/account-funding',
  'troubleshooting/build-publish',
  'troubleshooting/deployment',
  'troubleshooting/execution-coverage',
  'troubleshooting/config-bootstrap',
  'troubleshooting/logs',
  'troubleshooting/billing-retirement',
  'troubleshooting/support',
  'legal/index',
  'legal/master-terms',
  'legal/service-credits-and-payments-policy',
  'legal/acceptable-use-policy',
  'legal/data-processing-addendum',
  'legal/subprocessors',
  'legal/privacy-notice',
  'legal/cookie-notice',
  'legal/marketplace-terms',
  'legal/marketplace-notice-and-action-policy',
];

const v5ReleaseContract = JSON.parse(readFileSync(v5ReleaseContractPath, 'utf8'));
const v5DocumentationModes = ['release_gated', 'promotion_prepared', 'public'];
const v5Mode = v5ReleaseContract.documentationMode;
const v5PromotedIds = [
  'build/manifest-v5',
  'operate/runtime-ssh-v5',
  'reference/manifest-v5',
];
const v5PagesPromoted = v5Mode === 'promotion_prepared' || v5Mode === 'public';
// BKLG-20260904-25fj published the three V6 customer pages.
const v6PublishedIds = [
  'operate/private-ingress-v6',
  'reference/manifest-v6',
  'troubleshooting/private-ingress-v6',
];
const expectedIds = [
  ...baseExpectedIds,
  ...(v5PagesPromoted ? v5PromotedIds : []),
  ...v6PublishedIds,
];

// The contractual suite remains Version 1.0, effective 1 September 2026
// (orchestrator Q-20260904-mm3v). The three product-analytics notices moved to
// Version 1.1 on 8 September 2026. The review artefacts that
// are not customer documents stay `draft: true`, which excludes them from the
// production build. Keep both lists explicit so adding, publishing or
// accidentally exposing a legal document changes this check.
const legalPublishedIds = [
  'legal/index',
  'legal/master-terms',
  'legal/service-credits-and-payments-policy',
  'legal/acceptable-use-policy',
  'legal/privacy-notice',
  'legal/data-processing-addendum',
  'legal/cookie-notice',
  'legal/marketplace-terms',
  'legal/marketplace-notice-and-action-policy',
  'legal/subprocessors',
];
const legalReviewDraftIds = [
  'legal/legal-review-memorandum',
  'legal/change-log',
  'legal/launch-sign-off-matrix',
  'legal/implementation-copy',
  'legal/marketplace-publisher-terms',
];
const legalPublishedVersionLine = 'Version 1.0 — effective 1 September 2026';
const legalPublishedVersionLines = new Map([
  ['legal/privacy-notice', 'Version 1.1 — effective 8 September 2026'],
  ['legal/cookie-notice', 'Version 1.1 — effective 8 September 2026'],
  ['legal/subprocessors', 'Version 1.1 — effective 8 September 2026'],
]);

function walk(directory) {
  return readdirSync(directory, {withFileTypes: true}).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

function check(condition, message) {
  if (!condition) errors.push(message);
}

function idFor(file) {
  return relative(docsRoot, file).split(sep).join('/').replace(/\.md$/, '');
}

const files = walk(docsRoot).filter((file) => extname(file) === '.md').sort();
const baranFiles = walk(baranRoot).filter((file) => extname(file) === '.md').sort();

// Unreleased contracts drafted ahead of implementation. They are written as
// though final so the design can be reviewed for inconsistency before coding
// starts, so they must build and be link-checked — but they document a
// capability no customer can reach, and `reference/capabilities.md` stays the
// availability owner. Same treatment as the private-alpha Baran pages: kept out
// of the sidebar, out of the sitemap, and out of the inventory.
const candidateDraftIds = new Set([
  // BKLG-20260904-25fj keeps self-custody unannounced until Master Terms.
  'operate/self-custody-v6',
  'reference/service-discovery-v6',
  'reference/service-discovery-native',
  'guides/native-peer-discovery',
  'troubleshooting/peer-connectivity',
]);
const unlistedIds = new Set([
  ...(!v5PagesPromoted ? v5PromotedIds : []),
  'configure/clustering',
  'build/encrypted-javascript',
  // The V7 public-HTTP manifest contract, prepared from the merged grammar (BKLG-20260926-2r3t, per BKLG-20260906-5w4m); promotion is a later release gate, not this page.
  'reference/manifest-v7',
  // The Billing Spend guide, prepared from the served spendHistory contract (BKLG-20260922-kmc0); BKLG-20260922-j7nu promotes it.
  'organizations/spend-analysis',
  // The Compute guide, prepared from the committed Compute route vectors (BKLG-20260923-5y9y); BKLG-20260922-j7nu promotes it.
  'organizations/compute',
  // The Google sign-in and invitation guide, prepared from ADR-0155 and the merged Google packets (BKLG-20260923-v8en); BKLG-20260921-spd9 promotes it.
  'get-started/google-sign-in',
  // The Console New application guide, prepared from the merged Console flow (BKLG-20260922-1g4v); BKLG-20260624-8s1v promotes it into the GitHub guide.
  'get-started/console-application',
]);

const ids = files
  .map(idFor)
  .filter((id) => !unlistedIds.has(id) && !candidateDraftIds.has(id) && !legalReviewDraftIds.includes(id))
  .sort();
check(
  JSON.stringify(ids) === JSON.stringify([...expectedIds].sort()),
  `page inventory differs\nexpected: ${[...expectedIds].sort().join(', ')}\nactual: ${ids.join(', ')}`,
);

for (const id of candidateDraftIds) {
  const content = readFileSync(join(docsRoot, `${id}.md`), 'utf8');
  check(/^draft: true$/mu.test(content.split('---')[1] ?? ''), `${id}: candidate must remain a draft`);
  check(content.includes(':::danger[Not released]'), `${id}: candidate needs its release notice`);
  check(!readFileSync(sidebarPath, 'utf8').includes(`'${id}'`), `${id}: candidate must stay out of navigation`);
}

for (const id of unlistedIds) {
  const file = join(docsRoot, `${id}.md`);
  if (!existsSync(file)) {
    check(false, `unlisted page ${id} is declared but missing`);
    continue;
  }
  const content = readFileSync(file, 'utf8');
  check(content.startsWith('---\nunlisted: true\n'), `${id}: unreleased page is not unlisted`);
  const requiredNotice = id === 'build/encrypted-javascript'
    ? ':::caution[Registered V5 release required]' : ':::danger[Not released]';
  check(content.includes(requiredNotice), `${id}: gated page omits its remaining release notice`);
}

for (const id of legalReviewDraftIds) {
  const file = join(docsRoot, `${id}.md`);
  if (!existsSync(file)) {
    check(false, `legal review draft ${id} is declared but missing`);
    continue;
  }
  const content = readFileSync(file, 'utf8');
  const frontmatterEnd = content.indexOf('\n---\n', 4);
  const frontmatter = frontmatterEnd > 4 ? content.slice(4, frontmatterEnd) : '';
  check(/^draft: true$/mu.test(frontmatter), `${id}: legal review page is not a Docusaurus draft`);
  check(/not in force/i.test(content), `${id}: legal review page omits the not-in-force notice`);
  check(/3 September 2026/i.test(content), `${id}: legal review page omits the reviewed source date`);
}

// Published legal pages: no draft flag, their declared version line, no review
// residue, no factual placeholders, and no customer crypto-payment rail
// (ADR-0011: Stripe fiat only for v1).
for (const id of legalPublishedIds) {
  const file = join(docsRoot, `${id}.md`);
  if (!existsSync(file)) {
    check(false, `published legal page ${id} is declared but missing`);
    continue;
  }
  const content = readFileSync(file, 'utf8');
  const frontmatterEnd = content.indexOf('\n---\n', 4);
  const frontmatter = frontmatterEnd > 4 ? content.slice(4, frontmatterEnd) : '';
  check(!/^draft: true$/mu.test(frontmatter), `${id}: published legal page is still a draft`);
  const expectedVersionLine = legalPublishedVersionLines.get(id) ?? legalPublishedVersionLine;
  check(content.includes(expectedVersionLine), `${id}: published legal page omits ${expectedVersionLine}`);
  check(!/\[verify\]|\[insert\]|review draft|not in force/i.test(content), `${id}: published legal page retains review residue`);
  check(!/USDC|cryptoasset quote|### [0-9.]+ Cryptoasset payment|accept specified cryptoassets as payment/i.test(content), `${id}: published legal page offers a customer crypto rail`);
  check(!/marketplace-legal@/.test(content), `${id}: published legal page names the retired marketplace-legal mailbox`);
}
check(readFileSync(join(docsRoot, 'legal', 'master-terms.md'), 'utf8').includes('PROOF does not accept cryptoassets as payment.'), 'Master Terms lost the no-crypto-payment statement');
check(readFileSync(join(docsRoot, 'legal', 'master-terms.md'), 'utf8').includes('Customer is the sole Controller of any Personal Data in Distributed Workload Data'), 'Master Terms lost the customer-responsibility model for workload data');

const legalReviewSourceManifest = readFileSync(
  join(docsRoot, 'legal', 'source-sha256s.txt'),
  'utf8',
);
check(
  legalReviewSourceManifest.includes('733512277ff9385d9c8a4339e47ec150245c73bfd775b6248f71be172421d915'),
  'legal review source manifest omits the supplied final-bundle digest',
);

const approvedLegalIdentityDrafts = [
  readFileSync(join(docsRoot, 'legal', 'index.md'), 'utf8'),
  readFileSync(join(docsRoot, 'legal', 'master-terms.md'), 'utf8'),
  readFileSync(join(docsRoot, 'legal', 'privacy-notice.md'), 'utf8'),
];
const approvedLegalIdentityText = approvedLegalIdentityDrafts.join('\n');
for (const token of [
  'MOOSE LABS LTD',
  '11435949',
  'GB311456142',
  'The Old Bakery, Camden Road, Tunbridge Wells, England, TN1 2QP',
  'trading as **PROOF**',
  'hello@proof.computer',
]) {
  check(approvedLegalIdentityText.includes(token), `approved legal identity omits: ${token}`);
}
check(
  ![...legalReviewDraftIds, ...legalPublishedIds].some((id) => readFileSync(join(docsRoot, `${id}.md`), 'utf8').includes('trading as PROOF.COMPUTER')),
  'legal pages retain the rejected PROOF.COMPUTER trading name',
);
check(
  readFileSync(join(docsRoot, 'legal', 'launch-sign-off-matrix.md'), 'utf8').includes('Complete — owner approved 4 September 2026'),
  'contracting-entity sign-off is not recorded as complete',
);
check(
  readFileSync(join(docsRoot, 'legal', 'launch-sign-off-matrix.md'), 'utf8').includes('provide a non-production Liskov runtime configured with Stripe test API/webhook credentials'),
  'launch sign-off matrix lost the named Stripe canary owner action',
);
const launchSignOffMatrix = readFileSync(join(docsRoot, 'legal', 'launch-sign-off-matrix.md'), 'utf8');
check(
  launchSignOffMatrix.includes('Product/Legal verified all seven pre-existing non-personal organisations as internal'),
  'launch sign-off matrix lost the completed B2B-only existing-organisation verification',
);
check(
  launchSignOffMatrix.includes('exact legal copy belongs on sign-up, login and the Terms, not in the hero'),
  'launch sign-off matrix lost the approved Liskov homepage copy placement',
);
const masterTermsPage = readFileSync(join(docsRoot, 'legal', 'master-terms.md'), 'utf8');
check(masterTermsPage.includes('The Services are not available for consumer use.'), 'Master Terms lost the approved strict consumer boundary');
check(!masterTermsPage.includes('Consumer use requires separate written terms signed by PROOF.'), 'Master Terms still offers the rejected signed consumer exception');
const implementationCopyPage = readFileSync(join(docsRoot, 'legal', 'implementation-copy.md'), 'utf8');
check(implementationCopyPage.includes('liskov.business-eligibility.v1'), 'implementation copy omits the approved eligibility statement version');
check(implementationCopyPage.includes('There is no self-service or manual consumer exception.'), 'implementation copy omits the approved strict consumer response');
check(implementationCopyPage.includes('I am authorised to create this Workspace for **[Customer legal name]**.'), 'implementation copy omits the approved split clickwrap wording');
check(implementationCopyPage.includes('Create Workspace and accept'), 'implementation copy omits the approved clickwrap button');
check(!implementationCopyPage.includes('agree on behalf of **[Customer legal name]** to the **Order**'), 'implementation copy still accepts an Order before one exists');
check(launchSignOffMatrix.includes('Product/Legal approved the exact split Workspace/Order formation copy'), 'launch sign-off matrix lost the active LGL-04 approval');

const marketplaceTermsDraft = readFileSync(
  join(docsRoot, 'legal', 'marketplace-terms.md'),
  'utf8',
);
for (const token of [
  'Business users only — free listings only',
  'PROOF does not collect money or cryptoassets for a Publisher',
  'paid listings require separate terms and written activation by PROOF',
  'Reviews/ratings must not be enabled until PROOF has completed its Online Safety Act scope/risk work',
]) {
  check(marketplaceTermsDraft.includes(token), `Free Marketplace Terms omit reviewed launch boundary: ${token}`);
}

const allContent = [readFileSync(join(root, 'src', 'pages', 'index.tsx'), 'utf8')];
for (const file of files) {
  const id = idFor(file);
  const content = readFileSync(file, 'utf8');
  if (!legalReviewDraftIds.includes(id)) allContent.push(content);

  check(content.startsWith('---\n'), `${id}: missing frontmatter`);
  const frontmatterEnd = content.indexOf('\n---\n', 4);
  check(frontmatterEnd > 4, `${id}: malformed frontmatter`);
  const frontmatter = frontmatterEnd > 4 ? content.slice(4, frontmatterEnd) : '';
  check(/^title:\s+\S.+$/m.test(frontmatter), `${id}: missing title`);
  check(/^description:\s+\S.+$/m.test(frontmatter), `${id}: missing description`);

  let inFence = false;
  let h1Count = 0;
  let previousLevel = 0;
  for (const line of content.split('\n')) {
    if (/^```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const heading = /^(#{1,6})\s+\S/.exec(line);
    if (!heading) continue;
    const level = heading[1].length;
    if (level === 1) h1Count += 1;
    if (previousLevel > 0 && level > previousLevel + 1) {
      errors.push(`${id}: heading level jumps from h${previousLevel} to h${level}`);
    }
    previousLevel = level;
  }
  check(!inFence, `${id}: unclosed code fence`);
  check(h1Count === 1, `${id}: expected one H1, found ${h1Count}`);

  for (const match of content.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) {
    const label = match[1].trim().toLowerCase();
    const target = match[2].split('#')[0];
    check(!['here', 'click here', 'this'].includes(label), `${id}: non-descriptive link text "${match[1]}"`);
    if (!target || /^(?:https?:|mailto:|\/baran)/.test(target)) continue;
    if (target.startsWith('/liskov')) {
      const routeId = target.replace(/^\/liskov\/?/, '') || 'index';
      check(expectedIds.includes(routeId), `${id}: broken Liskov route ${target}`);
      continue;
    }
    const candidate = resolve(dirname(file), target);
    const valid = existsSync(candidate)
      || existsSync(`${candidate}.md`)
      || existsSync(join(candidate, 'index.md'));
    check(valid, `${id}: broken local link ${match[2]}`);
  }
}

const combined = allContent.join('\n');
check(!/\bBaran\b/.test(combined), 'normal Liskov documentation exposes private-alpha Baran');
for (const [pattern, explanation] of [
  [/\bliskov\.json\b/i, 'retired manifest filename'],
  [/proof liskov (?:admin|custody)\b/i, 'internal command prefix'],
  [/override-replacement-hold/i, 'internal replacement override'],
  [/\bzero[- ]trust\b/i, 'unsupported zero-trust claim'],
  [/\b(?:just(?! Tickets Ltd)|simply|obviously)\b/i, 'unfriendly shortcut word'], // "Not Just Tickets Ltd" is Plain's legal name in the Subprocessor Schedule
  [/\bblackbox\b|BLACKBOX_/i, 'internal logging implementation name'],
  [/\blockbox\b/i, 'internal secrets implementation name'],
  [/\bTBD\b|\bTODO\b|coming soon/i, 'placeholder copy'],
]) {
  check(!pattern.test(combined), `public content contains ${explanation}: ${pattern}`);
}

for (const oldDirectory of ['quickstart', 'policy']) {
  check(!existsSync(join(docsRoot, oldDirectory)), `legacy directory remains: ${oldDirectory}`);
}
const candidateGuideDir = join(docsRoot, 'guides');
check(existsSync(candidateGuideDir)
  && JSON.stringify(readdirSync(candidateGuideDir).sort()) === JSON.stringify(['native-peer-discovery.md']),
  'guides contains an unlisted page beyond the gated native peer candidate');
check(!existsSync(join(docsRoot, 'preview')), 'Preview navigation exists without confirmed availability');
check(!existsSync(join(docsRoot, 'marketplace', 'openclaw.md')), 'OpenClaw page exists without a versioned descriptor');
check(!existsSync(join(root, 'static', 'examples', 'liskov')), 'superseded downloadable Liskov examples remain public');

const retirementPage = readFileSync(join(docsRoot, 'operate', 'retire.md'), 'utf8');
const capabilitiesPage = readFileSync(join(docsRoot, 'reference', 'capabilities.md'), 'utf8');
const nativePeerPage = readFileSync(join(docsRoot, 'reference', 'service-discovery-native.md'), 'utf8');
const nativePeerGuide = readFileSync(join(docsRoot, 'guides', 'native-peer-discovery.md'), 'utf8');
const nativePeerTrouble = readFileSync(join(docsRoot, 'troubleshooting', 'peer-connectivity.md'), 'utf8');
const v6DiscoveryPage = readFileSync(join(docsRoot, 'reference', 'service-discovery-v6.md'), 'utf8');
const peerWireSource = '417ea4103a9353e6920d8e834cee4f403c228548';
const peerWireErrorSource = '6add59728348fc548712441fd3474cce20e83482';
const peerWireErrorMain = '8a6341913589a35aaa69a9890a427030aab0ee38';
const peerHelperErrorSource = '99b71fe6a58a719f687a451c3c527916fb969524';
const peerHelperErrorMain = '7ea72c085495ead23831648540c2f8b1bd64ea0c';
check([peerWireSource, peerWireErrorSource, peerWireErrorMain].every((id) => nativePeerPage.includes(id)),
  'native peer reference lost the owner wire source or merged amendment');
check(nativePeerPage.includes('fdd25375193aa147eb8548cfabef6a9b52569a50')
  && nativePeerPage.includes(peerHelperErrorSource)
  && nativePeerPage.includes(peerHelperErrorMain)
  && nativePeerPage.includes('44578e88e213856772b2976dbd35ca649f62f851'),
  'native peer reference lost helper or application source identity');
check(/\| Native direct IPv6 peer discovery on retained V5 jobs \| Internal, release-gated pilot/.test(capabilitiesPage),
  'native peer candidate was promoted or omitted in capabilities');
check(v6DiscoveryPage.includes('liskov.discovery.v1')
  && v6DiscoveryPage.includes('LISKOV_DISCOVERY_FILE')
  && v6DiscoveryPage.includes('Tailscale')
  && v6DiscoveryPage.includes('service-discovery-native.md'),
  'V6 Tailscale reference lost its distinct v1 boundary');
for (const [label, digest] of Object.entries({
  advertisement: 'f17b77e8c56512859aaaec8a6684b4e05dbd7d4fedbd83d945bb1d485fe7ce74',
  directory: 'f1b51194ba9564e98ae035879598a33d3fe80a2389b5f75888e9a465ec012685',
  'complete-empty': 'b1cfb303e7869e7dfcfc930afc73daa4d61bc3682c9b5052c44878dad3d3be1e',
  unavailable: '2e751fae689173e15828648c6b54dbd04f08cb94731696ce78671b2a93f1e8d0',
  'signed-error-health-request': '776f442927f3c951f2e134dba19e84a9dbb4ecbe22377645c7052001c4086ac4',
  'signed-error-health-canonical': '59d39043c6c982c3ba4d176451e9fddcd3d942df41df5358219f31654069f0d2',
})) {
  const marker = `<!-- owner-fixture:${label} -->\n\`\`\`json\n`;
  const start = nativePeerPage.indexOf(marker);
  const end = start < 0 ? -1 : nativePeerPage.indexOf('\n\`\`\`', start + marker.length);
  check(start >= 0 && end > start, `native peer ${label} vector missing`);
  if (start >= 0 && end > start) {
    const vector = nativePeerPage.slice(start + marker.length, end) + '\n';
    check(createHash('sha256').update(vector).digest('hex') === digest,
      `native peer ${label} vector differs from owner fixture`);
  }
}
const ownerFixture = (label) => {
  const marker = `<!-- owner-fixture:${label} -->\n\`\`\`json\n`;
  const start = nativePeerPage.indexOf(marker) + marker.length;
  const end = nativePeerPage.indexOf('\n\`\`\`', start);
  return JSON.parse(nativePeerPage.slice(start, end));
};
const errorHealthRequest = ownerFixture('signed-error-health-request');
const errorHealthCanonical = ownerFixture('signed-error-health-canonical');
const {signature: errorFixtureSignature, ...errorHealthUnsigned} = errorHealthRequest;
check(errorFixtureSignature === '00'
  && JSON.stringify(errorHealthUnsigned) === JSON.stringify(errorHealthCanonical)
  && JSON.stringify(Object.keys(errorHealthRequest.attrs).sort()) === JSON.stringify([
    'discoveryVersion', 'peerAdvertisementError', 'processAttempt', 'restartCount',
  ])
  && errorHealthRequest.attrs.discoveryVersion === 2
  && errorHealthRequest.attrs.peerAdvertisementError === 'invalid',
  'error-only signed health fixture lost its four-scalar v2 canonical shape');
check(nativePeerPage.includes('LISKOV_PEER_ADVERTISEMENT_FILE')
  && nativePeerPage.includes('LISKOV_PEER_DIRECTORY_FILE')
  && nativePeerPage.includes('discoveryVersion: 2')
  && nativePeerPage.includes('validUntilMs')
  && nativePeerPage.includes('peerSyncFailureCode'),
  'native peer reference lost literal helper/wire fields');
check(nativePeerGuide.includes('GET /api/v4/status')
  && nativePeerGuide.includes('POST /api/v4/actions')
  && nativePeerGuide.includes('GET /api/v4/research/{id}')
  && nativePeerGuide.includes('last_success_ms')
  && nativePeerGuide.includes('BKLG-20261010-7rez')
  && nativePeerGuide.includes('error-only v2 beat')
  && nativePeerGuide.includes('original expiry'),
  'native peer pilot guide lost its two-way verification or release gate');
for (const code of ['unsupported', 'no_ipv6', 'connect', 'tls', 'auth', 'identity', 'exchange']) {
  check(nativePeerTrouble.includes(code), `native peer troubleshooting omits ${code}`);
}
check(nativePeerTrouble.includes('error-only v2 health beat')
  && nativePeerTrouble.includes('not `complete_empty`')
  && nativePeerTrouble.includes('tracks `unsupported` inside the helper'),
  'native peer troubleshooting lost local error-only and old-server boundaries');
const githubActionsPage = readFileSync(join(docsRoot, 'build', 'github-actions.md'), 'utf8');
const buildRuntimeSdkPage = readFileSync(join(docsRoot, 'build', 'runtime-sdk.md'), 'utf8');
check(capabilitiesPage.includes('| Encrypted JavaScript payload delivery | Release-gated v1;'),
  'encrypted JavaScript must preserve the separate registered V5 public-release gate');
check(capabilitiesPage.includes('| Private customer code inside Cargo images | Not v1;'),
  'JavaScript acceptance must not silently promote Cargo cache confidentiality');

const liskovIndexPage = readFileSync(join(docsRoot, 'index.md'), 'utf8');
const setupPage = readFileSync(join(docsRoot, 'get-started', 'set-up-liskov.md'), 'utf8');
const processorsPage = readFileSync(join(docsRoot, 'operate', 'processors.md'), 'utf8');
const artifactPinHelper = readFileSync(join(root, 'scripts', 'post-slipway-artifact-pin.mjs'), 'utf8');
const marketplaceStartPage = readFileSync(join(docsRoot, 'get-started', 'marketplace.md'), 'utf8');
const serviceCreditsPage = readFileSync(join(docsRoot, 'organizations', 'service-credits.md'), 'utf8');
const recordsNotificationsPage = readFileSync(join(docsRoot, 'organizations', 'records-notifications.md'), 'utf8');
const chargesPage = readFileSync(join(docsRoot, 'organizations', 'charges.md'), 'utf8');
const outcomesPage = readFileSync(join(docsRoot, 'organizations', 'network-costs-and-outcomes.md'), 'utf8');
const costsCustodyPage = readFileSync(join(docsRoot, 'concepts', 'costs-custody.md'), 'utf8');
const deploymentsPage = readFileSync(join(docsRoot, 'operate', 'deployments-jobs.md'), 'utf8');
const billingRetirementPage = readFileSync(join(docsRoot, 'troubleshooting', 'billing-retirement.md'), 'utf8');
const accountFundingPage = readFileSync(join(docsRoot, 'troubleshooting', 'account-funding.md'), 'utf8');
const teamsPage = readFileSync(join(docsRoot, 'organizations', 'teams.md'), 'utf8');
const rolesPage = readFileSync(join(docsRoot, 'organizations', 'roles.md'), 'utf8');
check(capabilitiesPage.includes("Application execution detail's 30-day charge window"),
  'capabilities omit the released execution spend window');
check(serviceCreditsPage.includes('Reserved, not charged')
  && serviceCreditsPage.includes('a missing or failed read is')
  && serviceCreditsPage.includes('unavailable, not zero'),
  'Service Credit guide must distinguish missing reserve and charge reads from measured zero');
// BKLG-20260927-fytq — the retired Applications archive, released with
// liskov-rs bfaefc11 (oqn7 requester, yz6y spentLifetimeMicros) and liskov-ui
// f6b44c2 (r05a five-column archive). The supported path is the archive under
// Applications; it must not advertise the unreleased Billing Spend guide.
for (const [token, meaning] of [
  ['`/applications?view=retired`', 'the archive route'],
  ['| **Retired** |', 'the Retired column'],
  ['| **By** |', 'the By column'],
  ['| **Lifetime spend** |', 'the Lifetime spend column'],
  ['| **Receipt** |', 'the Receipt column'],
  ['not the Liskov worker that completed it', 'By is the requester, not the completing worker'],
  ['does not release,\nsettle, or refund anything', 'opening the archive is read-only'],
  ['**$0.00** means the ledger recorded this Application', 'recorded zero'],
  ['It is not zero, and it is\n  not an estimate', 'unattributed spend is not zero'],
  ['Open reserves, review holds, released reserves, and\norganization charges that name no Application are not part of it', 'reserves and unattributed charges are excluded'],
  ['still not proof\nof a zero gate', 'a legacy tombstone in the archive is not a safe retirement'],
]) {
  check(retirementPage.includes(token), `retirement page omits ${meaning}`);
}
// BKLG-20261005-lxvw — a safe-retirement receipt written after liskov-rs
// f7145bf3 declares application-deletion-receipt.v2 and carries the initial
// assessment as a digest and counts. A safe-retirement receipt written before
// that stays v1 and keeps the full initial assessment. Dropping either domain
// from operate/retire must fail this check.
check(
  retirementPage.includes('proof.liskov.application-deletion-receipt.v2') &&
    retirementPage.includes('proof.liskov.application-deletion-receipt.v1'),
  'retirement page must name both deletion-receipt contract versions',
);
check(/\*\*Spend 30d\*\*[\s\S]{0,200}trailing 30 days/.test(serviceCreditsPage)
  && /\*\*Lifetime spend\*\*[\s\S]{0,200}whole retained history/.test(serviceCreditsPage)
  && /Neither figure includes \*\*Held\*\* value/.test(serviceCreditsPage)
  && /\*\*Not reported\*\* means the ledger has no record[\s\S]{0,80}It is not zero/.test(serviceCreditsPage),
  'Service Credit guide must separate Lifetime spend from Spend 30d and Held, and Not reported from zero');
check(serviceCreditsPage.includes('](../operate/retire.md#find-a-retired-application)')
  && retirementPage.includes('](../organizations/service-credits.md#spend-on-the-applications-pages)'),
  'retirement archive and Service Credit spend sections must link each other');
check(!/spend-analysis|Billing Spend/.test(retirementPage + serviceCreditsPage),
  'archive spend docs must not advertise the unreleased Billing Spend guide');
check(capabilitiesPage.includes("retired archive's Lifetime spend"),
  'capabilities omit the released retired-archive Lifetime spend read');
// BKLG-20260903-ytrn — the Team page and the seat allowance.
//
// The seat rule is the launch decision of 2026-09-03: refuse beyond the
// allowance, no overage. These pin the parts a customer acts on, and the two
// claims the authorization model will not back.
check(
  /An invitation that would take the organization past\s+its allowance is refused/.test(teamsPage),
  'teams page does not state that an invitation past the seat allowance is refused',
);
check(
  /There is no seat overage/.test(teamsPage),
  'teams page omits the no-overage rule',
);
check(
  /the previous link stops\s+working/i.test(teamsPage),
  'teams page does not warn that resending retires the previous invitation link',
);
check(
  teamsPage.includes('| Free | 1 |') && teamsPage.includes('| Developer | 3 |')
    && teamsPage.includes('| Pro, Business, Scale, and Enterprise | Unlimited |'),
  'teams page omits the seats each plan includes',
);
check(
  /\| Organizations, persistent and request-scoped CLI selection, team invitations, assignable roles \| v1; the plan seat allowance is enforced at invite time with no overage/.test(capabilitiesPage),
  'capability matrix does not record the enforced seat allowance',
);
check(
  /These roles are \*\*not a ladder\*\*/.test(rolesPage),
  'roles page omits the not-a-ladder statement',
);
check(
  !/and above/i.test(rolesPage),
  'roles page describes a role hierarchy the authorization code does not have',
);
check(
  !/\bauditor\b/i.test(rolesPage) && !/\bauditor\b/i.test(teamsPage),
  'organization docs name a role (auditor) that has never existed',
);
check(
  /Grant or revoke Admin \| The \*\*Owner\*\* only/.test(rolesPage),
  'roles page does not record that granting Admin is the Owner\'s alone',
);
check(
  /changing or\s+removing someone's role, or suspending them, does not revoke their key/.test(rolesPage),
  'roles page omits that a role or suspension does not govern Runtime SSH keys',
);
check(
  !/suspending and reinstating a member is not yet available/.test(teamsPage),
  'teams page still says suspend/reinstate is unavailable',
);
check(
  /An admin can\s+\*\*suspend\*\* a member and \*\*reinstate\*\* them/.test(teamsPage),
  'teams page does not describe the suspend and reinstate control',
);
check(
  /keep their membership, their role, and their seat/.test(teamsPage),
  'teams page omits that a suspended member keeps role and seat',
);
check(
  /Suspending a member does not revoke Runtime SSH operator keys/.test(teamsPage),
  'teams page omits that suspension does not revoke Runtime SSH keys',
);

check(
  !/retirement contract[\s\S]{0,120}(?:still gated|release gate)/i.test(retirementPage),
  'retirement page retains the removed production release gate',
);
check(
  /\| Safe retirement and immutable receipt \| v1 \|/.test(capabilitiesPage),
  'capability matrix does not classify released retirement as v1',
);
check(githubActionsPage.includes('v1.2.2'), 'GitHub Actions page omits the verified v1 release');
check(githubActionsPage.includes('ipfs-endpoint'), 'GitHub Actions page omits the ipfs-endpoint input');
check(githubActionsPage.includes('LISKOV_IPFS_API_KEY'), 'GitHub Actions page omits the LISKOV_IPFS_API_KEY secret');
check(!combined.includes('ACURAST_IPFS_'), 'public Liskov docs reintroduce ACURAST_IPFS_');
// BKLG-20261006-71n0: from liskov-github-actions v2.3.0 the @v2 workflow uploads
// through Liskov-issued upload intents by default and requires organization-id.
// Every public @v2 caller must pass it; the Acurast proxy stays the explicit
// ipfs-endpoint override; the CLI upload (published through a pinned release)
// stays gated until its end-to-end production canary.
check(
  !githubActionsPage.includes('Acurast IPFS proxy without spending'),
  'GitHub Actions page still describes the Acurast proxy as the default upload',
);
for (const [token, meaning] of [
  ['`v2` moved to `v2.3.1`', 'the v2.3.1 release'],
  ['organization-id: YOUR_ORGANIZATION_ID', 'the organization-id input in the caller example'],
  ['`proof liskov whoami`', 'where the organization ID comes from'],
  ['single-use upload token', 'the Liskov-issued upload token'],
  ["reads the bytes back through PROOF's gateway", 'gateway readback'],
  ['`artifact_too_large`', 'the 8 MiB refusal code'],
  ['To use the Acurast IPFS proxy instead, set the `ipfs-endpoint` input', 'the explicit proxy override'],
]) {
  check(githubActionsPage.includes(token), `GitHub Actions page omits ${meaning}`);
}
{
  // Every public reusable-workflow caller, found by scanning, not a fixed list.
  // A caller is the YAML mapping around its `uses:` line: the lines at the same
  // or deeper indentation, before and after it, inside one fence or file.
  const callerFiles = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.(?:md|mdx|ya?ml)$/u.test(entry.name)) callerFiles.push(path);
    }
  };
  walk(join(root, 'docs'));
  walk(join(root, 'examples'));
  const indentOf = (line) => line.length - line.trimStart().length;
  const isBoundary = (line) => /^\s*```/u.test(line);
  let callerCount = 0;
  for (const callerPath of callerFiles) {
    const lines = readFileSync(callerPath, 'utf8').replace(/\r\n?/gu, '\n').split('\n');
    lines.forEach((line, index) => {
      const match = /^(\s*)(?:-\s+)?uses:\s*proof-computer\/liskov-github-actions\/\.github\/workflows\/acurast-app\.yml@([^\s#'"]+)/u.exec(line);
      if (!match) return;
      const indent = indentOf(line);
      const block = [line];
      for (let i = index - 1; i >= 0; i -= 1) {
        const prev = lines[i];
        if (isBoundary(prev) || (prev.trim() !== '' && indentOf(prev) < indent)) break;
        block.unshift(prev);
      }
      for (let i = index + 1; i < lines.length; i += 1) {
        const next = lines[i];
        if (isBoundary(next) || (next.trim() !== '' && indentOf(next) < indent)) break;
        block.push(next);
      }
      const text = block.join('\n');
      // A one-line illustration with no `with:` is not a runnable caller.
      if (!/^\s*with:\s*$/mu.test(text)) return;
      callerCount += 1;
      const ref = match[2];
      const where = `${callerPath}:${index + 1}`;
      if (ref === 'v2') {
        check(/^\s*organization-id:\s*\S/mu.test(text), `${where}: an acurast-app.yml@v2 caller omits organization-id`);
      } else {
        // A pin to a pre-v2.3.0 tag or a commit still calls the moving v2
        // actions, which need organization-id the old workflow cannot pass.
        check(/^\s*ipfs-endpoint:\s*\S/mu.test(text), `${where}: an acurast-app.yml@${ref} caller must set ipfs-endpoint`);
      }
    });
  }
  check(callerCount >= 6, `expected at least six runnable acurast-app.yml callers, found ${callerCount}`);
}
check(
  capabilitiesPage.includes('| Artifact upload through the Liskov IPFS service from a GitHub workflow | v1; the default upload of `liskov-github-actions` `v2.3.1`'),
  'capability matrix does not classify the default Liskov workflow upload at v2.3.1',
);
check(
  capabilitiesPage.includes('| Artifact upload through the Liskov IPFS service from the CLI | Release-gated v1; `proof liskov application artifact upload` in CLI `0.18.1`'),
  'capability matrix must keep the CLI upload release-gated at CLI 0.18.1',
);
check(!combined.includes('acurast-app.yml@v1'), 'public Liskov docs reintroduce acurast-app.yml@v1');
check(
  !/v1[^\n]{0,80}(?:not yet published|does not yet publish)/i.test(githubActionsPage),
  'GitHub Actions page retains the removed v1 release gate',
);
// BKLG-20261008-mmzr: liskov-github-actions v2.2.0 moved the runtime-image
// workflows to a V5 source document. The release is recorded, the path stays
// Internal, and no page may turn the contract note into a caller recipe until
// a customer-path run is observed in production.
const runtimeImageContract = JSON.parse(
  readFileSync(join(root, 'fixtures', 'liskov-runtime-image-workflow-contract.json'), 'utf8'),
);
check(
  runtimeImageContract.release?.tag === 'v2.2.0' &&
    runtimeImageContract.release?.commit === '2eef49238a02a0a17824abf9c697935aa73f5734' &&
    runtimeImageContract.release?.movingTag === 'v2',
  'runtime-image fixture: pin liskov-github-actions v2.2.0 and its release commit',
);
check(
  runtimeImageContract.frozenV4Line?.tag === 'v1.3.2' &&
    runtimeImageContract.frozenV4Line?.commit === 'c15b4b52d53bb7b7d631c2446151d994b93d2693',
  'runtime-image fixture: the V4 import line is frozen at v1.3.2',
);
check(
  runtimeImageContract.sourceDocument?.releaseMode === 'source' &&
    runtimeImageContract.sourceDocument?.runtimeKind === 'native_image' &&
    runtimeImageContract.sourceDocument?.importsManifest === false,
  'runtime-image fixture: @v2 takes a V5 native-image source document and imports nothing',
);
check(
  runtimeImageContract.availability === 'internal' &&
    runtimeImageContract.productionCustomerPathObserved === false,
  'runtime-image fixture: promotion needs a recorded production customer-path run and a capability-matrix change in the same release',
);
check(
  /\| General customer-authored Cargo\/runtime image \| Internal(?:;[^\n]*)? \|/.test(capabilitiesPage),
  'capability matrix no longer classifies the customer-authored Cargo/runtime image as Internal',
);
check(
  capabilitiesPage.includes('no `@v2` runtime-image run has been observed in production'),
  'capability matrix drops the missing production readback from the Cargo/runtime image row',
);
// Compared with line wrapping collapsed, so reflowing the prose is not a failure.
const runtimeImageSection = (githubActionsPage.split('\n## Runtime-image workflows are internal\n')[1] ?? '')
  .replace(/\s+/g, ' ');
check(runtimeImageSection !== '', 'GitHub Actions page omits the internal runtime-image workflow contract');
for (const token of [
  runtimeImageContract.release.tag,
  runtimeImageContract.frozenV4Line.tag,
  ...runtimeImageContract.workflows,
  runtimeImageContract.sourceDocument.input,
  '`release.mode` is `source`',
  '`runtime.kind` is `native_image`',
  ...runtimeImageContract.publicationEvidenceOutputs,
  runtimeImageContract.cargoSourceAssurance.input,
  ...runtimeImageContract.cargoSourceAssurance.outputs,
  ...runtimeImageContract.cargoSourceAssurance.lockfiles,
  '**Internal**',
  'not a supported recipe',
  'No `@v2` runtime-image run has been observed in production',
]) {
  check(runtimeImageSection.includes(token), `GitHub Actions page: internal runtime-image contract omits "${token}"`);
}
check(
  !/runtime-image\.yml@v\d/.test(combined) && !/actions\/(?:runtime-image-upload|source-assurance)@v\d/.test(combined),
  'public Liskov docs carry a runtime-image caller recipe while the path is Internal',
);
check(!liskovIndexPage.includes('./get-started/marketplace.md'), 'Liskov landing page recommends release-gated Marketplace launch');
check(setupPage.includes('Business use only'), 'setup page omits the business-only creation gate');
check(setupPage.includes('not pre-selected'), 'setup page does not state the eligibility checkbox default');
check(/Country where your business is\s+established/.test(teamsPage), 'organizations page omits the business-country field');
check(/There is no\s+self-service or manual consumer exception/.test(teamsPage), 'organizations page omits the strict consumer response');
check(capabilitiesPage.includes('business-purpose/18+/authority statement'), 'capability matrix omits the B2B-only organization boundary');
const statusesActionsErrorsPage = readFileSync(join(docsRoot, 'reference', 'statuses-actions-errors.md'), 'utf8');
for (const code of [
  'business_eligibility_required',
  'business_eligibility_version_mismatch',
  'business_country_required',
  'invalid_business_country_code',
]) {
  check(statusesActionsErrorsPage.includes(`\`${code}\``), `error reference omits ${code}`);
}
// BKLG-20260926-nbxn: Needs action means a current customer Hold on the
// organization Action Plan (liskov-rs 2i82/375q). A provider launch Liskov is
// still reconciling is In progress, possibly degraded, and owes no retry; the
// Console lists the current open execution beside Last finished (liskov-ui cnnz).
const statusActionPlanPage = readFileSync(join(docsRoot, 'operate', 'status-action-plan.md'), 'utf8');
const deploymentTroubleshootingPage = readFileSync(join(docsRoot, 'troubleshooting', 'deployment.md'), 'utf8');
const artifactWaitSection = deploymentTroubleshootingPage
  .split(/^## A new release waits for its artifact to be fetchable$/m)[1]?.split(/^## /m)[0];
check(artifactWaitSection !== undefined, 'deployment troubleshooting is missing the artifact wait section');
check(artifactWaitSection === undefined || artifactWaitSection.replace(/\s+/g, ' ').includes('charges nothing'),
  'deployment troubleshooting must say Liskov charges nothing during the artifact wait');
for (const code of [
  'execution_reconcile_required',
  'deployment_platform_uncertainty',
  'customer_funds_hold',
  'customer_app_fault_hold',
]) {
  check(statusesActionsErrorsPage.includes(`\`${code}\``), `status reference omits posture reason ${code}`);
}
check(
  /\| `execution_reconcile_required` \| Label \*\*Liskov checking launch\*\*[^\n]*`in_progress`, not actionable/.test(statusesActionsErrorsPage),
  'status reference does not classify execution_reconcile_required as non-actionable Liskov work',
);
check(
  !/deployment_blocked`[^\n]*needs customer/i.test(statusesActionsErrorsPage) &&
    !/blocked\/parked\/failed\/review deployment exposes customer action/.test(statusesActionsErrorsPage),
  'status reference still calls every blocked/parked/failed deployment a customer action',
);
check(
  /`state`[^\n]*`active`, `waiting`, `degraded`, `paused`, or `complete`/.test(statusesActionsErrorsPage),
  'status reference omits the served coarse state values',
);
check(
  /\*\*Needs action\*\* \| The Application has a current Hold on the organization Action Plan/.test(statusActionPlanPage),
  'status task does not tie Needs action to a current Action Plan Hold',
);
for (const token of ['Liskov checking launch', 'Degraded', 'Last finished', 'Current #N · slot', 'Release requested', 'Decisions owed']) {
  check(statusActionPlanPage.includes(token), `status task omits "${token}"`);
}
check(
  /A release\s+requested is not another decision owed/.test(statusActionPlanPage),
  'status task counts a requested release as another decision',
);
check(
  /## Degraded, but nothing is on the Action Plan/.test(deploymentTroubleshootingPage) &&
    /Do not submit, retry, release, pause, or resume to hurry/.test(deploymentTroubleshootingPage),
  'deployment troubleshooting omits the platform-owned reconciliation route',
);
check(
  !/retry now/i.test(statusActionPlanPage + deploymentTroubleshootingPage),
  'status or troubleshooting page invents a retry-now control',
);
// BKLG-20260923-mlx0: the redrawn organization Action Plan is live (liskov-ui
// 7xx1 1db5cf4, over liskov-rs bvzp 624b2aa). Jobs sit under their
// Application, every action confirms with an optional reason, a paused and
// held Application shows both gates, and each row carries its guidance.
for (const token of [
  'Jobs sit under their Application',
  'Every action asks first',
  'publish a new policy version',
  'two-step checklist',
  'The Application runs again when both are done',
  'Showing the first 100',
  'That is not an empty queue',
]) {
  check(statusActionPlanPage.includes(token), `status task omits the redrawn Action Plan's "${token}"`);
}
check(
  !/Each held slot is listed separately/.test(statusActionPlanPage) &&
    !/next-action prose stays on the execution detail, not in this queue/.test(statusActionPlanPage),
  'status task still describes the pre-redraw Action Plan',
);
// BKLG-20261005-0z5i: conditional guidance, not a rollout claim. Compared with
// liskov-rs docs/contracts/org-action-plan-placement-advice.md (4f1v + y3rc,
// 8d557305e) and liskov-ui's exact backend fixture and coexistence/unavailable
// tests in test/orgActionPlanPlacementAdvice.test.ts (r79r, 591e60b).
// The owner agreed the pa* states and served Policy link on 2026-10-09 (8bhz).
const pinAdviceTask = (statusActionPlanPage.split('### Optional processor-pin advice\n')[1] ?? '').split('\n## ')[0].replace(/\s+/g, ' ');
const pinAdviceReference = (statusesActionsErrorsPage.split('### Processor pin advice\n')[1] ?? '').split('\n### ')[0].replace(/\s+/g, ' ');
const diagnoseRetryPage = readFileSync(join(docsRoot, 'operate', 'diagnose-retry.md'), 'utf8');
const pinAdviceDiagnosis = (diagnoseRetryPage.split('## Advice and launch reconciliation\n')[1] ?? '').split('\n## ')[0].replace(/\s+/g, ' ');
const processorPlacementPage = readFileSync(join(docsRoot, 'configure', 'processor-placement.md'), 'utf8');
const pinAdvicePlacement = (processorPlacementPage.split('## When processor-pin advice is shown\n')[1] ?? '').split('\n## ')[0].replace(/\s+/g, ' ');
for (const [name, section] of [
  ['task', pinAdviceTask], ['reference', pinAdviceReference],
]) {
  for (const token of [
    'does not create a Hold', 'does not change the pin automatically',
    'Automatic retries continue', 'Decisions owed', 'rail badge',
    'Review processor pin', 'Opening', 'changes nothing',
    'unchanged and wait', 'admission', 'spend checks',
    'Job not identified', 'one hour',
  ]) {
    check(section.includes(token), `processor-pin advice ${name} loses its optional/read-only boundary: ${token}`);
  }
  check(/When (?:the \*\*Processor pin\*\* section is shown|supplied)/.test(section),
    `processor-pin advice ${name} makes an unconditional availability claim`);
}
for (const [reason, meaning] of [
  ['schedule_conflict', 'failed the scheduling check for the recorded window'],
  ['heartbeat_expired', 'has not reported a heartbeat within the age the policy allows'],
  ['heartbeat_unavailable', 'has no heartbeat recorded by Liskov'],
  ['heartbeat_in_future', 'reported its last heartbeat ahead of the chain clock'],
]) {
  check(pinAdviceReference.includes(`\`${reason}\``) && pinAdviceReference.includes(meaning),
    `processor-pin advice reference loses the owner-backed check: ${reason}`);
}
check(
  pinAdviceTask.includes('Advice has its own count') &&
    pinAdviceReference.includes('`holdCount` or `applicationCount`') &&
    pinAdviceReference.includes('`available: false`') &&
    pinAdviceReference.includes('not an empty successful result'),
  'processor-pin advice must keep separate counts and distinguish an unavailable read from empty advice',
);
check(
  !/Action Plan[^.]*lists only (?:Holds|jobs)/s.test(statusActionPlanPage + statusesActionsErrorsPage) &&
    !/Retryable work remains off the page/.test(statusActionPlanPage),
  'Action Plan still describes the whole page as stopped jobs only',
);
check(
  pinAdvicePlacement.includes('Opening the suggestion changes nothing') &&
    pinAdvicePlacement.includes('does not enable placement controls outside') &&
    pinAdvicePlacement.includes('leave the pin unchanged and wait') &&
    pinAdvicePlacement.includes('admission and spend checks'),
  'processor placement must preserve the existing support/publish boundary and the option to wait',
);
check(
  pinAdviceDiagnosis.includes('Do not retry, release a reserve, or broadcast again to fix a missing receipt') &&
    pinAdviceDiagnosis.includes('owns reconciliation') &&
    pinAdviceDiagnosis.includes('support bundle') &&
    pinAdviceDiagnosis.includes('does not supply a recovery action'),
  'diagnosis must leave a missing launch receipt with Liskov and retain safe support escalation',
);
const pauseResumePage = readFileSync(join(docsRoot, 'operate', 'pause-resume.md'), 'utf8');
for (const token of ['Resume anyway', 'Retiring an Application frees a slot', 'being retired', 'Try again']) {
  check(pauseResumePage.includes(token), `pause task omits the Console resume refusal "${token}"`);
}
// BKLG-20260921-bcag: the released Application cap is distinct from the
// job-slot pool; preserve Option B and the independent schedule/billing gates.
const applicationCapContract = JSON.parse(readFileSync(join(root, 'fixtures', 'liskov-application-cap-contract.json'), 'utf8'));
const capReference = statusesActionsErrorsPage.split('## Application cap refusals')[1]?.split('\n## ')[0] ?? '';
const capTroubleshooting = billingRetirementPage.split('## Organization is over its Application cap')[1]?.split('\n## ')[0] ?? '';
const normalizedCapText = (content) => content.replace(/\s+/g, ' ');
const capExample = capReference.match(/```json\n([\s\S]*?)\n```/);
check(capExample !== null && JSON.stringify(JSON.parse(capExample[1])) === JSON.stringify(applicationCapContract.applicationCap.publishResumeExample),
  'Application cap reference differs from the deployed owner response fixture');
check(applicationCapContract.applicationCap.withinCap === 'used <= limit' &&
  applicationCapContract.applicationCap.pauseReleasesSlot === false &&
  applicationCapContract.applicationCap.retiringReleasesSlot === false &&
  applicationCapContract.applicationCap.retiredReleasesSlot === true,
  'Application cap fixture changed the at-cap or slot-release boundary');
for (const [page, content] of [['reference', capReference], ['troubleshooting', capTroubleshooting]]) {
  const normalized = normalizedCapText(content);
  for (const token of ['organization_over_plan_caps', 'max_applications', 'used', 'limit',
    'publish/deploy', 'Run', 'resume', 'once', 'interval', 'continuous',
    'renew', 'recovery', 'replacement', 'before', 'spend',
    'organization_plan_caps_unavailable', 'Pausing does not release an Application slot',
    'used <= limit', '0.17.0']) {
    check(normalized.toLowerCase().includes(token.toLowerCase()), `Application cap ${page} omits ${token}`);
  }
  check(/trial lapse itself stops no running job/i.test(normalized), `Application cap ${page} implies trial lapse stops a job`);
  check(/does not automatically (?:choose|select) excess Applications to pause or retire/i.test(normalized),
    `Application cap ${page} omits the absence of automatic retirement or pause`);
}
check(capReference.includes('HTTP `403`') && capReference.includes('HTTP `200`') &&
  capReference.includes('`refusal.code`') && capReference.includes('`authorized: false`') &&
  capReference.includes('`reason: organization_over_plan_caps`'),
  'Application cap reference collapses the publish/resume, Run, or scheduled envelope');
for (const token of [applicationCapContract.applicationCap.billingCountPath, applicationCapContract.applicationCap.billingLimitPath,
  'used - limit', 'used: 3', 'limit: 2', 'A Retiring Application still holds its slot', 'contact support']) {
  check(normalizedCapText(capTroubleshooting).includes(token), `Application cap troubleshooting omits ${token}`);
}
for (const [page, content] of [['pause/resume', pauseResumePage], ['retirement', retirementPage]]) {
  for (const token of ['organization_over_plan_caps', 'max_applications', 'used', 'limit',
    'Pausing does not release an Application slot', 'Retired', 'change-plan.md']) {
    check(normalizedCapText(content).includes(token), `Application cap ${page} omits ${token}`);
  }
}
check(capabilitiesPage.includes('| Organization Application cap on new starts | v1;') &&
  capabilitiesPage.includes('CLI typed refusal output requires `0.17.0`'),
  'Capabilities omit the released Application cap or its packaged CLI prerequisite');
const capCliReference = readFileSync(join(docsRoot, 'reference', 'cli.md'), 'utf8');
check(capCliReference.includes(`proof plugins install ${applicationCapContract.cli.package}@${applicationCapContract.cli.version}`) &&
  normalizedCapText(capCliReference).includes('`0.14.0` does not preserve this typed refusal envelope'),
  'CLI reference omits the released version needed for typed cap refusal output');
// BKLG-20261002-11xy: one job-slot section, and the shared over-cap code names
// which cap it is. Neither page may mention a 256 job ceiling.
for (const token of ['## Job slots', '1,000', 'organization_job_slots']) {
  check(pauseResumePage.includes(token), `pause task omits the job-slot pool "${token}"`);
}
check(!pauseResumePage.includes('256'), 'pause task mentions 256');
check(
  statusesActionsErrorsPage.includes('`organization_job_slots`'),
  'Action Plan reference omits `organization_job_slots`',
);
check(!statusesActionsErrorsPage.includes('256'), 'Action Plan reference mentions 256');
for (const token of [
  '`stoppedAtMs`',
  '`releaseRequestedAtMs`',
  '`truncated`',
  '`overrideAction`',
  '`organization_over_plan_caps`',
  '`organization_plan_caps_unavailable`',
  '`application_retirement_active`',
  '`application_resume_blocked_by_replacement_hold`',
]) {
  check(statusesActionsErrorsPage.includes(token), `Action Plan reference omits ${token}`);
}
for (const [surface, content] of [['setup', setupPage], ['processor task', processorsPage]]) {
  check(content.includes('https://console.liskov.proof.computer'), `${surface} omits the permanent console link`);
  check(!content.includes('https://liskov.proof.computer'), `${surface} still recommends the retired apex`);
}
check(
  artifactPinHelper.includes('https://console.liskov.proof.computer/api/applications/{applicationId}/artifact-pins/github'),
  'artifact-pin helper still defaults to the retiring apex',
);
check(!/^## \d+\./m.test(marketplaceStartPage), 'Marketplace release-boundary page contains a step-by-step launch recipe');
check(serviceCreditsPage.includes('## Add Service Credits') && serviceCreditsPage.includes('**Add funds**'), 'Service Credit page omits the add-credit task');
check(/VAT is\s+collected separately: it never becomes Service Credit/.test(serviceCreditsPage), 'Service Credit read page omits the VAT/credit boundary');
check(recordsNotificationsPage.includes('subtotal before tax, VAT/tax, and total'), 'billing records page omits the typed invoice tax breakdown');
check(capabilitiesPage.includes('mints only the pre-tax Service Credit face value'), 'capability matrix omits the Checkout tax boundary');
// The owner bought a plan in production on 2026-12-20. Billing is ordinary
// customer behaviour, so no page may bring back a billing release warning.
for (const file of files.filter((file) => !idFor(file).startsWith('legal/'))) {
  const text = readFileSync(file, 'utf8').replace(/\s+/g, ' ');
  check(!/(?:checkout|issuance|paid[- ]plan activation|customer funding|paid billing)[^.|]{0,80}(?:release[- ]gated|not yet)|paid billing is (?:switched on|still in acceptance)|enabled billing environment|paid plans are not yet/i.test(text),
    `${idFor(file)}: carries a withdrawn billing release warning`);
}
check(
  chargesPage.includes('Execution evidence determines whether Liskov may settle a managed final charge.'),
  'charge task does not say what authorizes managed settlement',
);
check(
  /gross refund[\s\S]{0,180}settlement's locked rate/i.test(chargesPage),
  'charge task does not bind reclaim to finalized gross refund at the locked rate',
);
check(
  /included deregistration[\s\S]{0,320}no\s+deregistration was submitted/i.test(chargesPage),
  'charge task does not distinguish included zero from no submitted deregistration',
);
check(
  /accepted execution report/i.test(outcomesPage),
  'outcome page does not name accepted execution reports as the consumption driver',
);
check(
  /no\s+deregistration was submitted[\s\S]{0,260}never be read as a zero\s+return/i.test(outcomesPage),
  'outcome page does not distinguish a zero return from no submitted deregistration',
);
check(
  !/never charged for[\s\S]{0,80}transaction fee/i.test(outcomesPage),
  'outcome page claims native chain fees are never charged, which the net-reclaim path contradicts',
);
check(
  /recovered through your plan/i.test(outcomesPage),
  'outcome page does not state that native chain fees are recovered through the plan',
);
for (const [surface, content] of [
  ['capabilities', capabilitiesPage],
  ['charges', chargesPage],
  ['outcomes', outcomesPage],
  ['costs/custody', costsCustodyPage],
  ['deployment interpretation', deploymentsPage],
  ['billing troubleshooting', billingRetirementPage],
]) {
  check(/not\s+billed/i.test(content), `${surface} omits the managed no-report zero-charge rule`);
}
check(chargesPage.includes('report_absent_not_billed'), 'charge lifecycle omits the stable no-report settlement reason');
check(
  /self-custody[\s\S]{0,400}ACU movement remains immutable/i.test(costsCustodyPage),
  'costs/custody does not preserve immutable self-custody ACU accounting',
);
check(
  /no report filed[\s\S]{0,400}no\s+customer\s+action/i.test(billingRetirementPage),
  'billing troubleshooting does not close ordinary managed no-report rows without customer action',
);

// BKLG-20260926-bsr6 — ADR-0176 §1. Before a launch a managed V5 customer sees
// the per-job cap they authored and the reserve a run opens (perJob × jobs);
// no Console or CLI surface shows a pre-launch cost estimate. A page that asks
// the customer to review a quote promises a number the product does not show.
const spendLimitsPage = readFileSync(join(docsRoot, 'configure', 'spend-limits.md'), 'utf8');
check(
  /## Verify before launch\s+Review the per-job cap, the reserve a run opens \(per-job cap × jobs\),\s+available credit, duration, renewal, and parallelism together\./.test(spendLimitsPage),
  'spend limits page does not name the per-job cap and the reserve a run opens under "Verify before launch"',
);
for (const token of ['"unit": "service_credit_micros"', '"perJob":', '"rate":', '1,000,000 micros is USD 1.00', '../reference/manifest-v5.md#spend', '../reference/manifest-v4.md#deploymentspend']) {
  check(spendLimitsPage.includes(token), `spend limits page omits the V5 deployment.spend contract: ${token}`);
}
check(!/planck/i.test(spendLimitsPage), 'spend limits page teaches a planck amount instead of V5 Service Credit micros');

// BKLG-20261004-0be1 / ADR-0189: prepare the per-member guard explanation
// without promoting availability before the owner's complete release readback.
const fundsStopGuidance = readFileSync(join(docsRoot, 'operate', 'diagnose-retry.md'), 'utf8');
check(
  /V5 organization Max spend per deploy and its funds stop \| Release-gated v1;/.test(capabilitiesPage),
  'V5 organization per-deploy guard lacks its canonical release gate',
);
check(
  /:::caution Release-gated v1[\s\S]*?Do not\s+assume the guard protects a V5 launch yet\.[\s\S]*?:::/.test(spendLimitsPage),
  'spend limits promotes the V5 organization guard before release verification',
);
for (const token of ['maxSpendPerDeploy', 'custody amount plus fees', 'greater than', 'Equality passes', 'Zero is a real limit', 'absent limit', 'empty or malformed', 'stops its next renewal', 'takes no new reserve', 'v5_max_spend_per_deploy_exceeded']) {
  check(spendLimitsPage.includes(token), `spend limits omits an organization guard boundary: ${token}`);
}
check(
  /Two members each reserving `600000` micros[\s\S]*?combined reserve is USD 1\.20/.test(spendLimitsPage),
  'organization guard explanation does not distinguish per-member reserves from the run total',
);
for (const [surface, content] of [['spend limits', spendLimitsPage], ['funds-stop diagnosis', fundsStopGuidance]]) {
  check(/Liskov's own chain funding is a platform condition,\s*not a customer\s+funds stop/.test(content), `${surface} confuses platform funding with customer funds stops`);
  check(/adding credit alone does not/i.test(content), `${surface} implies credit overrides a cap`);
  check(/fresh\s+admissible attempt[\s\S]*?clears[\s\S]*?matching[\s\S]*?stop/.test(content), `${surface} omits the matching stop's admission-based recovery`);
}
check(
  /funds-stop readback\s+are \[release-gated\]/.test(fundsStopGuidance),
  'funds-stop diagnosis omits the V5 guard release gate',
);
check(
  /C\[Policy caps\] --> R\[Service Credit reserve\]/.test(chargesPage),
  'charge lifecycle flowchart does not run from policy caps straight to the Service Credit reserve',
);
check(!/\[Quote\]|A \*\*quote\*\*/.test(chargesPage), 'charge lifecycle defines a pre-launch quote');
const preLaunchQuote = /\| Quote \||\bquote\s*\/\s*reserve|\bquote,\s+(and\s+)?reserve|\breview[^.]{0,60}\bquote\b|Quotes, reserves, and final charges|\bquotes work\b|\bquoted and reserved\b/i;
for (const file of files) {
  if (idFor(file).startsWith('legal/')) continue;
  check(!preLaunchQuote.test(readFileSync(file, 'utf8')), `${idFor(file)}: presents a quote as something a customer reviews before launch`);
}


const sidebar = readFileSync(sidebarPath, 'utf8');
const publicEntry = allContent[0];
const siteConfig = readFileSync(join(root, 'docusaurus.config.ts'), 'utf8');
check(!publicEntry.includes('to="/liskov/quickstart"'), 'homepage links to retired quickstart route');
check(!publicEntry.includes('to="/liskov/guides"'), 'homepage links to retired guides route');
check(!publicEntry.includes('Baran'), 'homepage exposes private-alpha Baran');
check(!siteConfig.includes("label: 'Baran'"), 'navbar or footer exposes private-alpha Baran');
check(!siteConfig.includes("label: 'Baran Plugin'"), 'footer exposes the private-alpha Baran plugin');
for (const file of baranFiles) {
  const content = readFileSync(file, 'utf8');
  check(content.startsWith('---\nunlisted: true\n'), `${relative(baranRoot, file)}: private-alpha Baran page is not unlisted`);
}
check(readFileSync(join(baranRoot, 'index.md'), 'utf8').includes('Private alpha'), 'Baran landing omits private-alpha notice');
for (const id of expectedIds.filter((id) => !releaseGatedIds.includes(id))) {
  check(sidebar.includes(`'${id}'`), `sidebar omits ${id}`);
}
for (const id of releaseGatedIds) {
  check(!sidebar.includes(`'${id}'`), `sidebar exposes release-gated path ${id}`);
}
for (const id of unlistedIds) {
  check(!sidebar.includes(`'${id}'`), `sidebar exposes unreleased page ${id}`);
}
for (const id of legalReviewDraftIds) {
  check(!sidebar.includes(`'${id}'`), `sidebar exposes legal review draft ${id}`);
}
check(!/Preview|openclaw|cargo|marketplace/i.test(sidebar.replace(/'legal\/[a-z-]+'/g, '')), 'sidebar exposes an unavailable Preview/OpenClaw/Cargo/Marketplace path');
for (const id of legalPublishedIds) check(sidebar.includes(`'${id}'`), `sidebar omits published legal page ${id}`);

const redirectConfig = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
const redirectSources = new Set(redirectConfig.redirects.map((item) => item.source));
check(redirectSources.size === redirectConfig.redirects.length, 'redirect map contains duplicate sources');
for (const redirect of redirectConfig.redirects) {
  check(redirect.permanent === true, 'redirect is not permanent: ' + redirect.source);
  check(redirect.source !== redirect.destination, 'redirect loops to itself: ' + redirect.source);
  if (redirect.destination.startsWith('/liskov')) {
    const destinationId = redirect.destination.replace(/^\/liskov\/?/, '') || 'index';
    check(expectedIds.includes(destinationId) || expectedIds.includes(destinationId + '/index'), 'redirect has missing destination: ' + redirect.source + ' -> ' + redirect.destination);
  }
}
for (const oldPath of [
  '/liskov/quickstart',
  '/liskov/quickstart/install',
  '/liskov/quickstart/first-deploy',
  '/liskov/policy',
  '/liskov/guides',
  '/liskov/guides/github-launches',
  '/liskov/guides/sealed-secrets',
  '/liskov/reference/policy-schema',
  '/liskov/reference/reconcile-states',
  '/liskov/troubleshooting/replacement-holds',
]) {
  check(redirectSources.has(oldPath), `redirect map omits ${oldPath}`);
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const cliContract = JSON.parse(readFileSync(cliContractPath, 'utf8'));
const v5Manifest = JSON.parse(readFileSync(v5ManifestPath, 'utf8'));
const v5StarterManifest = JSON.parse(readFileSync(v5StarterManifestPath, 'utf8'));
const v5StarterPackage = JSON.parse(readFileSync(join(v5StarterRoot, 'package.json'), 'utf8'));
const v5StarterLock = readFileSync(join(v5StarterRoot, 'pnpm-lock.yaml'), 'utf8');
const v5StarterSource = readFileSync(join(v5StarterRoot, 'src', 'index.ts'), 'utf8').trim();
const v5StarterReadme = readFileSync(join(v5StarterRoot, 'README.md'), 'utf8');
const v5GuidePage = readFileSync(join(docsRoot, 'build', 'manifest-v5.md'), 'utf8');
const v5ReferencePage = readFileSync(join(docsRoot, 'reference', 'manifest-v5.md'), 'utf8');
const v5SshPage = readFileSync(join(docsRoot, 'operate', 'runtime-ssh-v5.md'), 'utf8');

check(
  capabilitiesPage.includes('Exact processor selection during Acurast warmup')
    && v5GuidePage.includes('`WarmupUntil`')
    && v5ReferencePage.includes('`WarmupUntil`')
    && deploymentTroubleshootingPage.includes('direct assignment can work'),
  'V5 exact warmup support boundary must appear in capabilities, first use, reference and troubleshooting',
);

check(v5DocumentationModes.includes(v5Mode), `V5 release contract: invalid documentationMode ${String(v5Mode)}`);
check(
  v5ReleaseContract.schema === 'proof.liskov.docs-v5-release-contract.v1',
  'V5 release contract: wrong schema',
);
// 2026-09-04 (BKLG-20260817-776u): availability transition release_gated → promoted.
// Production registration is v4_and_v5 (handler generation 96, activation-mode
// readiness green); every pinned consumer commit is contained in a released ref.
check(v5ReleaseContract.verifiedAt === '2026-09-07', 'V5 release contract: wrong verification date');
check(
  v5ReleaseContract.contract?.rcDigest === 'sha256:549272988045e9357c4945850706569ed8dc7f0c6f419b7cf5c57d54b294bb10',
  'V5 release contract: wrong RC digest',
);
check(
  v5ReleaseContract.contract?.manifestSchemaDigest === 'sha256:38ca88eefe599d9a13b0906fb7ae86be002fb7aa15767925a2fe11908fec95da',
  'V5 release contract: wrong manifest schema digest',
);
check(
  v5ReleaseContract.contract?.effectivePolicySchemaDigest === 'sha256:5907054022521f9926164d1e899fa89ecf931ea916da5d7989a6c58015053c30',
  'V5 release contract: wrong effective-policy schema digest',
);
check(
  v5ReleaseContract.contract?.productionRegistration === (v5PagesPromoted ? 'v4_and_v5' : 'v4_only'),
  'V5 release contract: production registration disagrees with the documentation mode',
);
check(
  v5ReleaseContract.contract?.activationAuthorized === v5PagesPromoted,
  'V5 release contract: activation authority disagrees with the documentation mode',
);
if (v5PagesPromoted) {
  check(v5ReleaseContract.contract?.handlerGeneration === 96, 'V5 release contract: wrong activated handler generation');
  check(Array.isArray(v5ReleaseContract.activation?.evidence) && v5ReleaseContract.activation.evidence.length >= 4, 'V5 release contract: promotion lacks activation evidence');
}
check(v5ReleaseContract.contract?.retainedCorpusCount === 25, 'V5 release contract: wrong retained corpus count');
check(v5ReleaseContract.contract?.implementationCloseoutRows === 31, 'V5 release contract: wrong closeout row count');
check(v5ReleaseContract.contract?.firstPublicMaxJobs === 2, 'V5 release contract: wrong first-public job bound');

for (const [consumer, commit] of Object.entries({
  cli: 'e135604ed2f6c59ffc737fce5fe08eaa19d77d0c',
  console: 'f07323a13e7890614e1a5aec754b08523f485f94',
  workflow: 'aa1b83f0fd4b08ac33a6c9970d2077885922d79c',
  cargoRuntime: '20444a833bd9eb627362171737cbc26f9f70901d',
  managedSshMatrix: '6bce5181c4c6160fa48001a653070f351138cf89',
})) {
  check(v5ReleaseContract.consumers?.[consumer]?.sourceCommit === commit, `V5 release contract: wrong ${consumer} commit`);
}
check(
  v5ReleaseContract.consumers?.examples?.retainedSetCommit === 'f9b6330ac76f9c77a3a74567d1f44e47eade7f48',
  'V5 release contract: wrong retained examples commit',
);
const v5ReleasedRefs = v5PagesPromoted
  ? { cli: 'v0.13.0', console: 'main@12cdad96ac8414984c34401d2caa857149979a22', workflow: 'v1.2.4', cargoRuntime: 'v0.10.37' }
  : { cli: null, console: null, workflow: null, cargoRuntime: null };
for (const [consumer, ref] of Object.entries(v5ReleasedRefs)) {
  check(
    v5ReleaseContract.consumers?.[consumer]?.releasedRefContainingCommit === ref,
    `V5 release contract: ${consumer} released ref must be ${String(ref)}`,
  );
}
if (v5PagesPromoted) {
  check(v5ReleaseContract.consumers?.cli?.packageVersion === cliContract.version, 'V5 release contract: CLI version disagrees with the CLI contract fixture');
  check(v5ReleaseContract.consumers?.workflow?.packageVersion === '1.2.4', 'V5 release contract: workflow release must be 1.2.4');
}

check(v5Manifest.schema === 'proof.liskov.application-manifest', 'V5 fixture: wrong manifest schema');
check(v5Manifest.schemaVersion === 5, 'V5 fixture: wrong schemaVersion');
check(v5Manifest.release?.mode === 'source', 'V5 fixture: first use must use source release');
check(v5Manifest.runtime?.kind === 'javascript', 'V5 fixture: first use must use JavaScript');
check(v5Manifest.runtime?.engine === 'nodejs', 'V5 fixture: first use must select the Node.js engine');
check(v5Manifest.execution?.mode === 'once', 'V5 fixture: first use must be one-shot');
check(v5Manifest.deployment?.schedule?.duration === '60s', 'V5 fixture: schedule must meet the provider 60-second minimum');
check(v5Manifest.deployment?.spend?.unit === 'service_credit_micros', 'V5 fixture: self-custody spend leaked into first use');
check(v5Manifest.state?.mode === 'off', 'V5 fixture: retained state must be explicitly off');
check(
  JSON.stringify(v5StarterManifest) === JSON.stringify(v5Manifest),
  'V5 starter: manifest differs from the retained fixture',
);
check(v5StarterPackage.packageManager === 'pnpm@10.33.0', 'V5 starter: pnpm version is not pinned');

for (const fixture of ['retained-v5-starter', 'builder-iteration']) {
  const fixtureRoot = join(root, 'examples', 'liskov-v1', fixture);
  const pkg = JSON.parse(readFileSync(join(fixtureRoot, 'package.json'), 'utf8'));
  check(pkg.scripts.build.includes('--format=cjs'), `${fixture}: Acurast requires a CommonJS artifact`);
  check(pkg.scripts.build.includes('node scripts/smoke-bundle.mjs'), `${fixture}: build must smoke the finished artifact`);
  const smoke = readFileSync(join(fixtureRoot, 'scripts', 'smoke-bundle.mjs'), 'utf8');
  check(smoke.includes('new Script(bundle'), `${fixture}: smoke must parse the actual bundle without executing bootstrap`);
}

check(
  v5StarterPackage.dependencies?.['@proof-computer/liskov-runtime'] === 'github:proof-computer/liskov-runtime-js#v0.3.38',
  'V5 starter: runtime SDK is not pinned to released v0.3.38',
);
for (const script of ['typecheck', 'test', 'build']) {
  check(typeof v5StarterPackage.scripts?.[script] === 'string', `V5 starter: missing ${script} script`);
}
for (const token of [
  'f3cd9d4748900ed570f76d2d25cea1676a4b3464',
  "specifier: github:proof-computer/liskov-runtime-js#v0.3.38",
]) {
  check(v5StarterLock.includes(token), `V5 starter: lock file omits ${token}`);
}
for (const token of [
  'bootstrapLiskovRuntime',
  "logging: {mode: 'required'}",
  "secrets: {mode: 'background'}",
  "runtime.log('starter.fetch.completed'",
]) {
  check(v5StarterSource.includes(token), `V5 starter: source omits ${token}`);
}
check(v5StarterReadme.includes('does not claim ingress, durable state, a custom image'), 'V5 starter: README expands an unsupported boundary');
for (const deferredRoot of ['ingress', 'integrations', 'cohort', 'hooks']) {
  check(!(deferredRoot in v5Manifest), `V5 fixture: deferred root present: ${deferredRoot}`);
}
const firstV5SourceBlock = /```ts title="src\/index\.ts"\n([\s\S]*?)\n```/u.exec(v5GuidePage);
check(firstV5SourceBlock !== null, 'V5 guide: missing checked starter source block');
if (firstV5SourceBlock !== null) {
  check(firstV5SourceBlock[1].trim() === v5StarterSource, 'V5 guide: starter source differs from the checked fixture');
}
const createCommandIndex = v5GuidePage.indexOf('proof liskov application create hello-liskov');
const bindingCommandIndex = v5GuidePage.indexOf('proof liskov application source-binding set hello-liskov');
const workflowIndex = v5GuidePage.indexOf('uses: proof-computer/liskov-github-actions/.github/workflows/acurast-app.yml@v2');
check(
  createCommandIndex >= 0 && createCommandIndex < bindingCommandIndex && bindingCommandIndex < workflowIndex,
  'V5 guide: Application create and source binding must precede the first dependent workflow build',
);
for (const command of [
  'pnpm install --frozen-lockfile',
  'pnpm typecheck',
  'pnpm test',
  'pnpm build',
  'test -s dist/bundle.js',
]) {
  check(v5GuidePage.includes(command), `V5 guide: local starter verification omits ${command}`);
}
const firstV5ManifestBlock = /```json title="\.liskov\/application-manifest\.json"\n([\s\S]*?)\n```/u.exec(v5GuidePage);
check(firstV5ManifestBlock !== null, 'V5 guide: missing checked first-manifest block');
if (firstV5ManifestBlock !== null) {
  try {
    check(
      JSON.stringify(JSON.parse(firstV5ManifestBlock[1])) === JSON.stringify(v5Manifest),
      'V5 guide: first manifest differs from the checked fixture',
    );
  } catch {
    check(false, 'V5 guide: first manifest block is not JSON');
  }
}

for (const page of [v5GuidePage, v5ReferencePage]) {
  for (const deferredRoot of ['ingress', 'integrations', 'cohort', 'hooks']) {
    check(!new RegExp(`"${deferredRoot}"\\s*:`, 'u').test(page), `V5 docs author deferred root ${deferredRoot}`);
  }
  check(!/"unit"\s*:\s*"acu_planck"/u.test(page), 'V5 docs author deferred self-custody spend');
  check(!/"kind"\s*:\s*"(?:tailscale|acurast_tunnel|cloudflare_tunnel)"/u.test(page), 'V5 docs author a deferred provider');
}
for (const token of [
  'first public capability and entitlement limit is **exactly 2**',
  'proof liskov application manifest validate',
  'proof liskov application policy explain',
  ...(v5PagesPromoted
    ? [
        'proof liskov application create',
        'proof liskov application source-binding set',
        'proof liskov application policy publish',
        '--expected-pointer-version',
        'acurast-app.yml@v2',
        'v1.2.4',
        'does not run again on its own',
      ]
    : ['aa1b83f0fd4b08ac33a6c9970d2077885922d79c']),
]) {
  check(v5GuidePage.includes(token), `V5 guide omits ${token}`);
}
check(
  v5ReferencePage.includes('GET /api/application-manifest/v5/schema'),
  'V5 reference omits the owner-served authored schema endpoint',
);
check(
  /\| Simultaneous jobs \| Manifest V4 is v1 at exactly `1`; retained V5 is (?:release-gated|v1) at one or two jobs;/.test(capabilitiesPage),
  'capability matrix does not distinguish the V4 and retained V5 job bounds',
);
for (const token of [
  'runtime-ssh operator-key add',
  'runtime-ssh operator-key remove',
  'future attachment snapshots only',
  // Was `no customer CLI`, the honest statement while nothing could revoke a
  // live attachment. BKLG-20260903-suie shipped the command, so the token that
  // has to be present is the command itself; the retracted sentence is
  // asserted absent below.
  'runtime-ssh attachment revoke',
  'RUNTIME_SSH_HOST_KEY_MISMATCH',
  'one-time ticket',
  'leaves workload health unchanged',
  // BKLG-20260805-awz6: the snapshot is immutable and the withdrawal is a
  // separate deny layer; the connection reports both so drift is inspectable.
  'never narrowed in place',
  'authorizedKeyFingerprints',
  'snapshotKeyFingerprints',
  'withdrawnKeyFingerprints',
  'runtime_ssh_operator_key_withdrawn',
  'withdrawn-key list',
  // BKLG-20260817-776u: register before the first launch, or the run stays degraded.
  'first launch',
  'runtime_ssh_operator_key_registry_empty',
  // BKLG-20260813-gebd / BKLG-20260903-futx: both blast radii, and ADR-0112 metering.
  // BKLG-20260924-seyr (ADR-0158): a relaunched sandbox reconnects and re-pins;
  // a clean helper stop still ends access for the run.
  'The relay is a single machine',
  'relaunches the job\'s sandbox',
  'stops cleanly',
  'host.previousFingerprint',
  'It never accepts any\nother mismatch',
  'log overage rate',
]) {
  check(v5SshPage.includes(token), `V5 Managed SSH guide omits ${token}`);
}
check(!v5SshPage.includes('through support'), 'V5 Managed SSH guide must not send revocation to support (BKLG-20260903-suie: no such route)');

if (v5Mode === 'release_gated') {
  check(v5ReleaseContract.availability === 'Release-gated v1', 'V5 gated source map has wrong availability');
  check(/Retained Manifest V5 \/ Policy V5 exact pair \| Release-gated v1/.test(capabilitiesPage), 'capabilities prematurely promote V5');
  check(v5GuidePage.includes('not a released package'), 'V5 gated guide must not imply the CLI source commit is released');
  for (const id of v5PromotedIds) check(!sidebar.includes(`'${id}'`), `sidebar prematurely exposes ${id}`);
} else {
  check(v5ReleaseContract.availability === 'v1', 'V5 promotion source map has wrong availability');
  check(/Retained Manifest V5 \/ Policy V5 exact pair \| v1/.test(capabilitiesPage), 'capabilities omit promoted V5');
  check(v5SshPage.includes('Preview on Developer and above'), 'V5 Managed SSH guide must state the promoted plan boundary');
  check(/Retained V5 managed Runtime SSH policy path \| Preview on Developer and above/.test(capabilitiesPage), 'capabilities omit the promoted V5 managed SSH boundary');
  check(v5ReferencePage.includes('| Production registration | `v4_and_v5`'), 'V5 reference still claims V4-only registration');
  check(v5ReferencePage.includes('| Activation authorized | `true` |'), 'V5 reference still claims activation is unauthorized');
  check(v5ReferencePage.includes('does not run again on its own'), 'V5 reference must state the once re-run boundary (BKLG-20260903-6ni6)');
  check(
    v5ReferencePage.includes('The hand-off tolerance is twice the renewal lead and at most one window:'),
    'V5 reference must state the hand-off tolerance in its own words (BKLG-20261112-9l6l)',
  );
  check(
    v5ReferencePage.includes('20 minutes under the standard ten-minute lead when the window is at least'),
    'V5 reference must keep 20 minutes beside at most one window (BKLG-20261112-9l6l)',
  );
  check(v5ReferencePage.includes('pro-rata'), 'V5 reference must state pro-rata charge for a window cut by until (BKLG-20261112-9l6l)');
  check(
    v5ReferencePage.includes('no window is booked and no Service Credit is reserved'),
    'V5 reference must state that too little time books no window (BKLG-20261112-9l6l)',
  );
  check(v5ReferencePage.includes('7 minutes'), 'V5 reference must state the 7-minute bring-up floor (BKLG-20261112-9l6l)');
  check(
    v5ReferencePage.includes('`first_window_short_before_until`') && v5ReferencePage.includes('`policyVersion.publicationNotices`'),
    'V5 reference must name the shipped publication warning code and response member (BKLG-20261112-9l6l)',
  );
  check(
    v5ReferencePage.includes('The CLI and the Console do not display it.'),
    'V5 reference must not claim the CLI or Console displays the near-until warning (BKLG-20261112-9l6l)',
  );
  check(!v5GuidePage.includes('not a released package'), 'V5 promoted guide still calls the CLI commit unreleased');
  for (const stale of ['V4-only', 'not authorized', 'not available in production']) {
    for (const page of [v5GuidePage, v5ReferencePage, v5SshPage]) check(!page.includes(stale), `promoted V5 page retains stale gate text: ${stale}`);
  }
  for (const id of v5PromotedIds) check(sidebar.includes(`'${id}'`), `sidebar omits promoted ${id}`);
  for (const page of [v5GuidePage, v5ReferencePage, v5SshPage]) {
    check(!page.startsWith('---\nunlisted: true\n'), 'promoted V5 page remains unlisted');
    check(!page.includes(':::danger[Not released]'), 'promoted V5 page retains not-released notice');
  }
}

check(manifest.schema === 'proof.liskov.application-manifest', 'fixture: wrong manifest schema');
check(manifest.schemaVersion === 4, 'fixture: wrong schemaVersion');
check(manifest.release?.artifact?.encryption?.mode === 'none', 'fixture: the supported baseline example must use unencrypted IPFS bundles');
check(manifest.deployment?.parallelism === 1, 'fixture: public parallelism must be 1');
check(manifest.deployment?.placement?.processorSelection?.mode === 'open_market', 'fixture: public placement must be open_market');
check(manifest.deployment?.lifecycle?.renewal?.mode === 'after_scheduled_end', 'fixture: unsupported renewal recipe');
check(manifest.deployment?.lifecycle?.update?.existingJobs?.mode === 'run_until_scheduled_end', 'fixture: unsupported predecessor behavior');
check(manifest.deployment?.lifecycle?.recovery?.runtimeFailure?.mode === 'wait_until_scheduled_end', 'fixture: unsupported runtime recovery');
check(!('ingress' in manifest), 'fixture: general ingress must not appear in the public recipe');
check(manifest.observability?.logs?.enabled === true, 'fixture: managed logging must be enabled explicitly');
check(
  JSON.stringify(Object.keys(manifest.observability?.logs ?? {})) === JSON.stringify(['enabled']),
  'fixture: public logging recipe must use only observability.logs.enabled',
);

const encryptedContract = JSON.parse(readFileSync(join(root, 'fixtures/liskov-encrypted-code-contract.json'), 'utf8'));
const encryptedRecipe = readFileSync(join(docsRoot, 'build/encrypted-javascript.md'), 'utf8');
check(encryptedContract.mode === 'aes-256-gcm-payload-v1', 'encrypted code fixture: wrong delivery mode');
check(encryptedContract.runtimeVersion === '0.3.30' && encryptedContract.cliVersion === '0.13.0', 'encrypted code fixture: wrong released owners');
// Preserve the dated production acceptance above; bind the newly released
// loader independently so a package update cannot rewrite that evidence.
check(encryptedContract.loaderRelease?.actionVersion === '2.1.0' &&
  encryptedContract.loaderRelease?.actionCommit === '6e5f75a556677dabd1964ddaae4f03f4925de0e8' &&
  encryptedContract.loaderRelease?.runtimeVersion === '0.3.35' &&
  encryptedContract.loaderRelease?.runtimeCommit === 'c25fea688d77b78cccaa01a00d4f9fd124c8693f',
  'encrypted code: pin Actions 2.1.0 and its released runtime SDK');
check(encryptedRecipe.includes('Actions `v2.1.0` includes runtime SDK `0.3.35`') &&
  encryptedRecipe.includes('acurast-app.yml@v2.1.0') &&
  encryptedRecipe.includes('Previously uploaded artifacts') &&
  !encryptedRecipe.includes('acurast-app.yml@v1'),
  'encrypted code: recipe must use the released loader and explain artifact immutability');
check(encryptedContract.productionAccepted === true, 'encrypted code: preserve accepted production execution');
check(encryptedContract.actionVersion === '1.3.2' && encryptedContract.actionCommit === 'c15b4b52d53bb7b7d631c2446151d994b93d2693',
  'encrypted code: the released action must include the job-directory bootstrap');
check(encryptedContract.registeredV5PublicReleaseRequired === true && encryptedRecipe.includes('Registered V5 release required'),
  'encrypted code: production proof must not silently promote the wider V5 release');
check(encryptedContract.productionEvidence?.jobId === '160393' &&
  encryptedContract.productionEvidence?.loaderStage === 'application.encrypted_code.loaded' &&
  encryptedContract.productionEvidence?.applicationStage === 'application.encrypted_canary' &&
  encryptedContract.productionEvidence?.verification === 'runtime-signature-v2',
  'encrypted code: acceptance needs both signed loader and application outcomes');
check(capabilitiesPage.includes('production execution is verified') && !encryptedRecipe.includes(':::danger[Not released]'),
  'encrypted code: remove the superseded encryption-specific acceptance notice');
for (const token of [encryptedContract.mode, encryptedContract.keySecretId, encryptedContract.keyEnvironment,
  encryptedContract.buildKeySecret, '--paused', '--dry-run', 'encrypted_code_verified', 'encrypted_code_start_failed', 'encrypted_code_failure_detail', 'lockbox_response_key_missing',
  'PROOF can access', 'Cargo', 'plaintext digest', 'ciphertext digest']) {
  check(encryptedRecipe.includes(token), `encrypted code recipe omits contract token: ${token}`);
}
const encryptedExample = readFileSync(join(root, 'examples/liskov-v1/encrypted-module.mts'), 'utf8').trim();
check(encryptedRecipe.includes(encryptedExample), 'encrypted code module differs from typechecked fixture');

const cliPage = readFileSync(join(docsRoot, 'reference', 'cli.md'), 'utf8');
check(cliContract.package === '@proof-computer/proof-cli-liskov', 'CLI fixture: wrong package');
check(cliContract.version === '0.20.0', 'CLI fixture: wrong released version');
check(cliContract.command === 'liskov:application:logs', 'CLI fixture: missing logs command');
check(cliContract.flags?.limit?.minimum === 1 && cliContract.flags?.limit?.maximum === 500, 'CLI fixture: wrong log limit bounds');
check(
  JSON.stringify(cliContract.flags?.origin) === JSON.stringify(['all', 'customer', 'runtime-ssh', 'runtime_ssh']),
  'CLI fixture: wrong log origins',
);
check(
  cliContract.flags?.organization?.environment === 'LISKOV_ORGANIZATION' &&
    cliContract.flags?.organization?.maximumUtf8Bytes === 255 &&
    cliContract.flags?.organization?.resolution === 'exact-id-before-exact-slug',
  'CLI fixture: wrong request-scoped organization selector contract',
);
check(cliPage.includes(`\`${cliContract.package}\` \`${cliContract.version}\``), 'CLI page omits the fixture package version');

// BKLG-20261121-zis0: CLI 0.19.0 lists dark V8 payload commands. They stay
// Internal, named from the CLI reference, and out of every other page.
check(
  /\| Native Cargo payload upload, V8 manifest validation and workload revision status \(CLI `0\.19\.0`\) \| Internal;/.test(capabilitiesPage)
    && capabilitiesPage.includes('`v8_production_registration_not_activated`')
    && capabilitiesPage.includes('for a retained V5 Application it returns an empty list'),
  'capability matrix no longer classifies CLI 0.19.0 native payload upload, V8 validation, and workload revisions as Internal',
);
const applicationReads = cliPage.split('## Application reads')[1]?.split('\n## ')[0] ?? '';
const jobProvenanceVersion = '`0.19.1`';
const executionShowRow = applicationReads.split('\n').find((line) => line.startsWith('| `application execution show APPLICATION_ID` |')) ?? '';
for (const token of [jobProvenanceVersion, 'provenance', '`--json`', '`executions`', '`explanation`', '`schedule`']) {
  check(executionShowRow.includes(token), `CLI execution show reference omits ${token}`);
}
check(
  applicationReads.includes('application workload-revisions')
    && applicationReads.includes('--kind native_payload')
    && applicationReads.includes('--descriptor')
    && applicationReads.includes('](./capabilities.md#account-marketplace-and-release)')
    && !applicationReads.includes('| `application workload-revisions')
    && !applicationReads.includes('| `application artifact upload'),
  'CLI reference must name the Internal V8 payload commands, link the capability row, and give them no table row',
);
check(
  cliPage.includes('also accepts a dark V8 document, which cannot be published')
    && cliPage.includes('`--export PATH` writes the validated document to a new file'),
  'CLI reference manifest validate row omits dark V8 or --export',
);
for (const file of files) {
  const id = idFor(file);
  if (id.startsWith('reference/')) continue;
  const page = readFileSync(file, 'utf8');
  for (const token of ['workload-revisions', 'native_payload']) {
    check(!page.includes(token), `${id} mentions ${token} outside reference/ while the V8 payload commands are Internal`);
  }
}

const executionConvergenceContract = JSON.parse(readFileSync(executionConvergenceContractPath, 'utf8'));
check(
  executionConvergenceContract.schema === 'proof.liskov.docs-execution-convergence-contract.v1',
  'execution-convergence contract: wrong schema',
);
check(
  executionConvergenceContract.envelope?.schema === 'proof.liskov.execution-convergence.v1',
  'execution-convergence contract: wrong envelope schema',
);
check(
  executionConvergenceContract.envelope?.budgetBytes === 49152,
  'execution-convergence contract: wrong budget',
);
check(
  executionConvergenceContract.owners?.console?.commit === '96e3f0638d948b24b516ed7713761784ad62c80f',
  'execution-convergence contract: wrong Console commit',
);
check(
  executionConvergenceContract.owners?.api?.commit === '2db522130b314a044f7c50ee530c610d32868b4e',
  'execution-convergence contract: wrong API commit',
);
check(
  executionConvergenceContract.owners?.cli?.commit === '150b7c96d0caa23e757222dd1eb0288db48a368d',
  'execution-convergence contract: wrong CLI commit',
);
check(
  executionConvergenceContract.owners?.cli?.npmContainsCommit === false,
  'execution-convergence contract: CLI source must not be claimed as an npm release',
);
check(
  executionConvergenceContract.writerActivationAuthorized === false,
  'execution-convergence contract: writer activation must stay unauthorized',
);
check(
  executionConvergenceContract.actionPlanRoutesToCoverage === true
    && executionConvergenceContract.newCustomerMutation === false,
  'execution-convergence contract: Action Plan must keep Coverage routing with no new mutation',
);
check(
  /\| Console Coverage and Executions convergence strip \| v1;/.test(capabilitiesPage),
  'capability matrix omits the released Console convergence strip',
);
check(
  /\| CLI execution-convergence sibling on `application execution show` \| Release-gated v1;/.test(capabilitiesPage),
  'capability matrix does not gate the unreleased CLI convergence sibling',
);
check(
  /\| Desired-execution candidate writer selection \| Internal; incumbent remains selected/.test(capabilitiesPage),
  'capability matrix omits the incumbent writer boundary',
);
check(
  cliPage.includes('150b7c96d0caa23e757222dd1eb0288db48a368d'),
  'CLI reference omits the unreleased convergence source commit',
);
for (const token of ['application logs APP_REF', '--limit', '--deployment', '--job', 'runtime-ssh', '--json', '--follow', '--from-start', '--event', '--ndjson']) {
  check(cliPage.includes(token), `CLI page omits managed logging contract token: ${token}`);
}
check(cliContract.sshCommand === 'liskov:ssh', 'CLI fixture: missing Runtime SSH command');
check(
  JSON.stringify(cliContract.sshArguments) === JSON.stringify(['APP']),
  'CLI fixture: wrong Runtime SSH arguments',
);
for (const flag of ['identity', 'print-command', 'accept-host-key']) {
  check(cliContract.sshFlags?.[flag] !== undefined, `CLI fixture: missing Runtime SSH flag ${flag}`);
  check(cliPage.includes(`--${flag}`), `CLI page omits Runtime SSH flag: --${flag}`);
}

// Availability transition (published in v0.7.0 on 2026-08-15, documented
// 2026-09-03, BKLG-20260813-wh4o): the operator-key registry commands.
// Registering is never a grant; the page must keep saying so.
//
// Availability transition (v0.9.0 on 2026-09-03, BKLG-20260805-awz6):
// `operator-key remove` now withdraws the key's access as well, and the
// `withdrawn-key` family reaches a key with no registry row. The earlier
// "does not revoke access" sentence was true and is now false, so it must not
// return; the drain rule for a session already open is the sentence that
// replaces it, because a reader who believes an open session is cut is the
// new failure the wording exists to prevent.
check(
  JSON.stringify(cliContract.operatorKeyCommands) ===
    JSON.stringify([
      'liskov:runtime-ssh:operator-key:add',
      'liskov:runtime-ssh:operator-key:list',
      'liskov:runtime-ssh:operator-key:remove',
    ]),
  'CLI fixture: wrong operator-key command ids',
);
for (const flag of ['name', 'identity', 'public-key-file']) {
  check(cliContract.operatorKeyAddFlags?.[flag] !== undefined, `CLI fixture: missing operator-key add flag ${flag}`);
  check(cliPage.includes(`--${flag}`), `CLI page omits operator-key add flag: --${flag}`);
}
for (const token of [
  'operator-key add',
  'operator-key list',
  'operator-key remove',
  'does not grant access',
  'withdraws its access',
  'ingress.ssh.provider.authorizedKeys',
]) {
  check(cliPage.includes(token), `CLI page omits operator-key contract token: ${token}`);
}
check(!cliPage.includes('does not revoke access'), 'CLI page repeats the retracted non-revocation claim');
// BKLG-20260925-my1k: `application vars list|set|unset` exist (Q-20260920-9s7a), so the
// Variables page must not return to saying the CLI cannot write a value.
const variablesPage = readFileSync(join(docsRoot, 'configure', 'variables.md'), 'utf8');
check(
  !variablesPage.includes('does not provide a public v1 command'),
  'Variables page still says the CLI has no v1 command for writing variable values',
);
// BKLG-20261002-kxf9: use the first published version that includes these commands.
const varsRelease = 'in `0.17.0` and later.';
check(
  variablesPage.includes('`vars` commands are available ' + varsRelease),
  'Variables page omits the released CLI vars version',
);
for (const command of ['list APP_REF', 'set APP_REF NAME VALUE', 'unset APP_REF NAME']) {
  const row = cliPage.split('\n').find((line) => line.startsWith(`| \`application vars ${command}\` |`));
  check(row?.endsWith(`Available ${varsRelease} |`), `CLI reference omits the released version for application vars ${command}`);
}
check(
  JSON.stringify(cliContract.withdrawnKeyCommands) ===
    JSON.stringify([
      'liskov:runtime-ssh:withdrawn-key:add',
      'liskov:runtime-ssh:withdrawn-key:list',
      'liskov:runtime-ssh:withdrawn-key:remove',
    ]),
  'CLI fixture: wrong withdrawn-key command ids',
);
check(cliContract.operatorKeyRemoveWithdrawsAccess === true, 'CLI fixture: operator-key remove must withdraw access');
check(
  cliContract.withdrawalDrain?.establishedSessions === 'drain' &&
    cliContract.withdrawalDrain?.maximumSessionDurationSeconds === 7200 &&
    cliContract.withdrawalDrain?.heartbeatTimeoutSeconds === 60,
  'CLI fixture: wrong withdrawal drain bounds',
);
for (const flag of ['fingerprint', 'identity', 'reason']) {
  check(cliContract.withdrawnKeyAddFlags?.[flag] !== undefined, `CLI fixture: missing withdrawn-key add flag ${flag}`);
  check(cliPage.includes(`--${flag}`), `CLI page omits withdrawn-key add flag: --${flag}`);
}
for (const token of [
  'withdrawn-key add',
  'withdrawn-key list',
  'withdrawn-key remove',
  'drains',
  'two-hour maximum session duration',
  'revokedTicketCount',
]) {
  check(cliPage.includes(token), `CLI page omits withdrawal contract token: ${token}`);
}
// Availability transition (v0.10.0, BKLG-20260903-suie): an attachment can be
// revoked deliberately. Until this shipped, both SSH pages said in as many
// words that there was no customer command, no console control and no
// support-reachable route that cut a live attachment. That was true and is now
// false, so — as with awz6's retraction — the old sentence must not return, and
// the two facts that replace it are the blast radius (the whole attachment,
// everyone on it) and the one thing revocation still does not do (cut a session
// already open).
check(
  JSON.stringify(cliContract.attachmentCommands) ===
    JSON.stringify([
      'liskov:runtime-ssh:attachment:list',
      'liskov:runtime-ssh:attachment:revoke',
    ]),
  'CLI fixture: wrong attachment command ids',
);
check(cliContract.attachmentRevokeFailureCode === 'operator_revoked', 'CLI fixture: wrong revoke failure code');
check(cliContract.attachmentRevokeEndsTheJob === false, 'CLI fixture: revoking must not end the job');
check(cliContract.attachmentListFlags?.['include-terminal'] !== undefined, 'CLI fixture: missing attachment list flag');
for (const token of [
  'attachment list',
  'attachment revoke',
  'newlyRevoked',
  '--include-terminal',
]) {
  check(cliPage.includes(token), `CLI page omits attachment contract token: ${token}`);
}

const operatePage = readFileSync(join(docsRoot, 'operate', 'runtime-ssh.md'), 'utf8');
check(operatePage.includes('operator-key add'), 'operate/runtime-ssh omits the operator-key add command');
check(/does not\s+grant access/.test(operatePage), 'operate/runtime-ssh omits the non-grant statement');
check(!/does not revoke access/.test(operatePage), 'operate/runtime-ssh repeats the retracted non-revocation claim');
// BKLG-20261007-8g0w / ADR-0045: forwarding changes the managed-session
// contract without changing Preview availability or upgrading existing jobs.
for (const token of [
  '`proof-cli-liskov` `0.17.0` or later',
  '-L 127.0.0.1:18080:127.0.0.1:8080 -N',
  '-D 127.0.0.1:1080 -N',
  'Both flags are repeatable',
  'client accepts any destination host',
  '`-N` requests no remote command',
  'Remote forwarding (`-R`) is refused',
  'A job keeps the helper it started with',
  'Dropbear `-j` refuses both `-L` and `-D` until that job',
  'starts again on a helper that allows forwarding',
  'Forwarded bytes count against the same log allowance and Service Credit',
]) {
  check(operatePage.includes(token), `operate/runtime-ssh omits managed forwarding contract: ${token}`);
}
check(/It does not publish a port or serve traffic to\s+anyone/.test(operatePage), 'operate/runtime-ssh lost the non-ingress boundary');
check(/:::info Preview\s+Runtime SSH through the Liskov relay is available on Developer and above/.test(operatePage), 'operate/runtime-ssh forwarding changed Preview or plan availability');
for (const token of [
  'withdrawn-key add',
  'withdrawn-key remove',
  'runtime_ssh_operator_key_withdrawn',
  'is **not** cut',
  'two-hour maximum',
  'end the job',
]) {
  check(operatePage.includes(token), `operate/runtime-ssh omits withdrawal token: ${token}`);
}
// BKLG-20260805-rykk (gateway, deployed 2026-09-03): the relay names which of
// four situations refused an operator, and each calls for a different customer
// action. `credential_rejected` in particular must be described as a platform
// fault, not a key problem: it was the sole symptom of the 2026-08-18 to
// 2026-09-03 outage in which no session could open.
for (const code of [
  'access_proxy_rejected_session_already_open',
  'access_proxy_rejected_connector_not_registered',
  'access_proxy_rejected_connector_unavailable',
  'access_proxy_rejected_credential_rejected',
]) {
  check(operatePage.includes(code), `operate/runtime-ssh omits refusal code ${code}`);
  check(v5SshPage.includes(code), `operate/runtime-ssh-v5 omits refusal code ${code}`);
}
check(operatePage.includes('This is not your key'), 'operate/runtime-ssh must say credential_rejected is not the key');
for (const token of [
  'runtime_ssh_service_credit_required',
  'currentPeriod.byteAllowance.runtimeSshServiceCreditRequired',
  'Billing & funding',
  'already open continues',
]) {
  check(operatePage.includes(token), `operate/runtime-ssh omits Service Credit refusal token: ${token}`);
}
for (const page of [operatePage, v5SshPage]) {
  check(!/no support-reachable route/.test(page), 'an SSH page repeats the retracted no-revocation-route claim');
  check(!/no way to cut access to a current attachment/.test(page), 'an SSH page repeats the retracted no-revocation claim');
  check(page.includes('attachment revoke'), 'an SSH page omits the attachment revoke command');
  check(page.includes('operator_revoked'), 'an SSH page omits the operator_revoked failure code');
  check(
    /Integrations → Liskov-Managed Runtime\s+SSH/.test(page) && /select \*\*Revoke\*\*/.test(page),
    'an SSH page omits the Console attachment-revoke path',
  );
}

// Availability transition (2026-08-05): Runtime SSH moved from an internal
// allowlist to plan entitlement. The capability page owns that claim, and it
// must stay distinct from hosted inbound ingress, which remains outside v1.
//
// Availability transition (2026-08-06, published 2026-09-03): the entitlement
// split by provider. Availability restated (2026-09-04, BKLG-20260903-k0ay):
// the accepted six-plan ladder ratified the catalog's boolean inheritance, so
// the Liskov-operated relay is sold from Developer upward and the
// customer-owned Tailscale provider from Pro upward. The two rows must never
// share a tier again, because a reader generalizing one provider's tier to the
// other is the failure this split exists to prevent.
// The same release states the relay's single-machine blast radius and that
// relay traffic draws on the plan's included log volume (owner decisions of
// 2026-09-03, ADR-0112 in the orchestrator).
check(
  /\| Runtime SSH into your own running job, Liskov-operated relay \| Preview on Developer and above/.test(capabilitiesPage),
  'capabilities: managed Runtime SSH must be classified Preview on Developer and above',
);
check(
  /\| Runtime SSH into your own running job, your own Tailscale network \| Preview on Pro and above/.test(capabilitiesPage),
  'capabilities: customer-owned Tailscale Runtime SSH must be classified Preview on Pro and above',
);
const integrationsPage = readFileSync(join(docsRoot, 'operate', 'integrations.md'), 'utf8');
check(
  /revoke one attachment for\s+everyone on it without ending the job/.test(integrationsPage),
  'integrations: managed SSH omits the Console attachment-revoke boundary',
);
check(
  integrationsPage.includes('**Live**') && integrationsPage.includes('**Roadmap**'),
  'integrations: must state the two catalogue statuses',
);
check(
  /Liskov-Managed SSH/.test(integrationsPage) && /GitHub App/.test(integrationsPage) && /Telegram/.test(integrationsPage),
  'integrations: live rows must name Managed SSH, GitHub App, and Telegram',
);
check(
  /\| Runtime SSH into your own running job, your own Tailscale network \| Preview on Pro and above\. Access is revoked by disabling the integration, which cannot be undone\./.test(capabilitiesPage),
  'capabilities: Tailscale access is revoked by disabling the integration, which cannot be undone',
);
check(
  !/listed as Roadmap in Integrations until a live policy version can name it/.test(capabilitiesPage),
  'capabilities: Tailscale must not stay listed as Roadmap until a live policy can name it',
);
check(
  /\/settings\/integrations/.test(integrationsPage) && /\/settings\/runtime-ssh/.test(integrationsPage),
  'integrations: must name the Console catalogue and the one-release Runtime SSH URL',
);
// Availability transition (2026-11-22, BKLG-20261111-p5f2): Dashboard
// Connect GitHub and Integrations → GitHub App open the public GitHub App
// in a new tab. Owner: liskov-ui PR 298 (e3688387) and liskov-rs PR 2012,
// production api build 1c20ded3aee87f5918bb70b41f4364e53f9d3341.
check(
  integrationsPage.includes('**Install on GitHub ↗**') && integrationsPage.includes('**Manage on GitHub ↗**'),
  'integrations: GitHub App section must name Install on GitHub and Manage on GitHub',
);
check(
  integrationsPage.includes('**Connect GitHub ↗**'),
  'integrations: must describe the Dashboard Connect GitHub control',
);
check(
  integrationsPage.includes('github.com/apps/liskov-by-proof')
    && !/github\.com\/apps\/liskov-by-proof\//.test(integrationsPage),
  'integrations: must name the public GitHub App page and no other GitHub App URL',
);
check(
  /GitHub returns you to this page/.test(integrationsPage)
    && /GitHub returns you to the Console's GitHub App page/.test(integrationsPage),
  'integrations: must say GitHub returns you to the Console GitHub App page',
);
check(
  !/it does not change it/.test(integrationsPage),
  'integrations: must not say the Console page does not change the installation',
);
check(
  !/Tailscale network \| Preview on (Starter|Enterprise|Developer) /.test(capabilitiesPage),
  'capabilities: the retired Tailscale availability claims must not return',
);
check(
  /single machine/.test(capabilitiesPage) && /included log volume/.test(capabilitiesPage),
  'capabilities: managed Runtime SSH must state the single-machine relay and the shared log allowance',
);
check(
  /relaunches the job's sandbox, managed SSH reconnects/.test(capabilitiesPage)
    && /ends managed SSH for that job until the next run/.test(capabilitiesPage)
    && /job itself is unaffected/.test(capabilitiesPage),
  'capabilities: managed Runtime SSH must state the sandbox-relaunch reconnect and the helper/sidecar blast radius beside the single-gateway acceptance',
);
for (const token of [
  'Developer and above',
  'single machine',
  'included log volume',
  'Pro and above',
  'runtime_ssh_provider_plan_required',
  'relaunches the job\'s sandbox',
  'stops cleanly',
]) {
  check(
    readFileSync(join(docsRoot, 'operate', 'runtime-ssh.md'), 'utf8').includes(token),
    `operate/runtime-ssh omits ${token}`,
  );
}
// BKLG-20260903-k0ay deleted the four-plan catalog. `starter` and `team` are
// not plan ids any more, so no page may name them.
for (const page of ['operate/runtime-ssh.md', 'operate/runtime-ssh-v5.md', 'reference/capabilities.md', 'reference/manifest-v5.md']) {
  check(
    !/\b(Starter|Team)\b/.test(readFileSync(join(docsRoot, ...page.split('/')), 'utf8')),
    `${page}: the retired Starter/Team plan names must not return`,
  );
}
check(
  /\| Liskov-hosted HTTP\/SSH ingress \| Not v1 \|/.test(capabilitiesPage),
  'capabilities: hosted inbound ingress must stay Not v1 and distinct from Runtime SSH',
);

// Availability transition (2026-08-15): CLI log reads gained live follow and
// full-history cursor pagination (BKLG-20260815-k3tf). The CLI reference must
// document the streaming flags and no longer claim they are absent.
check(cliPage.includes('--follow'), 'CLI reference omits the released --follow streaming flag');
check(cliPage.includes('--from-start'), 'CLI reference omits the released --from-start pagination flag');
check(!/no follow\/tail/i.test(cliPage), 'CLI reference retains the removed no-follow/tail claim');

for (const retired of cliContract.retiredCommands ?? []) {
  check(!combined.includes(retired.replaceAll(':', ' ')), `public docs expose retired CLI command: ${retired}`);
}

const workflow = readFileSync(workflowPath, 'utf8');
check(workflow.includes('acurast-app.yml@v2'), 'workflow fixture: missing released @v2 reference');
check(workflow.includes('id-token: write'), 'workflow fixture: missing OIDC permission');
check(workflow.includes('contents: read'), 'workflow fixture: missing contents permission');
check(workflow.includes('authored-manifest-path:'), 'workflow fixture: missing manifest input');
check(!/yes-spend|bearer|LISKOV_TOKEN/i.test(workflow), 'workflow fixture: contains a spend or bearer credential');

const v5StarterWorkflow = readFileSync(v5StarterWorkflowPath, 'utf8');
for (const token of [
  'acurast-app.yml@v2',
  'id-token: write',
  'contents: read',
  'app-id: hello-liskov',
  'entrypoint: bundle.js',
  'authored-manifest-path: .liskov/application-manifest.json',
]) {
  check(v5StarterWorkflow.includes(token), `V5 starter workflow: missing ${token}`);
}
check(!/yes-spend|bearer|LISKOV_TOKEN/i.test(v5StarterWorkflow), 'V5 starter workflow: contains a spend or bearer credential');

// BKLG-20260908-w0oi: the recommended entry route reaches the retained V5
// path end to end. The landing page's first recommendation is the GitHub
// journey; that journey installs the released CLI from the contract fixture
// (never the 0.7.0 plugin that predates `application source-binding`), copies
// the checked starter, and creates and binds the Application before the first
// push that runs the dependent workflow build, then publishes from it.
const entryRouteGithubPage = readFileSync(join(docsRoot, 'get-started', 'github.md'), 'utf8');
const entryRouteChoosePage = readFileSync(join(docsRoot, 'get-started', 'choose-your-path.md'), 'utf8');
const landingStartLink = /Start with \*\*\[[^\]]+\]\(([^)]+)\)\*\*/u.exec(liskovIndexPage);
check(
  landingStartLink?.[1] === './get-started/github.md',
  'entry route: the Liskov landing page must recommend the GitHub journey first',
);
check(/Manifest V5/.test(liskovIndexPage), 'entry route: the landing page does not name the Manifest V5 path');
check(
  /\| \*\*GitHub\*\* \| v1 with retained Manifest V5 source import\. \|/.test(entryRouteChoosePage),
  'entry route: choose-your-path does not classify GitHub as the retained V5 path',
);
check(
  !/Available only where Manifest V4 publication is enabled/.test(entryRouteChoosePage),
  'entry route: choose-your-path still gates the GitHub path on Manifest V4 publication',
);
check(
  entryRouteGithubPage.includes(`proof plugins install @proof-computer/proof-cli-liskov@${cliContract.version}`),
  `entry route: the GitHub journey does not install the released CLI ${cliContract.version}`,
);
for (const fileId of ['index', 'get-started/index', 'get-started/choose-your-path', 'get-started/set-up-liskov', 'get-started/github', 'get-started/first-deployment', 'build/manifest-v5']) {
  const page = readFileSync(join(docsRoot, `${fileId}.md`), 'utf8');
  check(
    !/proof-cli-liskov@0\.7\.0/.test(page),
    `entry route: ${fileId} installs the pre-source-binding CLI 0.7.0`,
  );
}
check(
  !/^## \d+\. Author Manifest V4/mu.test(entryRouteGithubPage),
  'entry route: the GitHub journey still authors Manifest V4 as its first-use step',
);
check(
  entryRouteGithubPage.includes('examples/liskov-v1/retained-v5-starter'),
  'entry route: the GitHub journey does not copy the checked V5 starter',
);
check(
  v5StarterManifest.applicationId === 'hello-liskov' && v5StarterWorkflow.includes('app-id: hello-liskov'),
  'entry route: the starter manifest or workflow names a different Application than the journey creates',
);
{
  const order = [
    'proof plugins install @proof-computer/proof-cli-liskov@',
    'pnpm install --frozen-lockfile',
    'proof liskov application manifest validate',
    'proof liskov application create hello-liskov',
    'proof liskov application source-binding set hello-liskov',
    'git push origin main',
    'proof liskov application source-binding show hello-liskov',
    'proof liskov application policy publish hello-liskov',
    'proof liskov application policy explain hello-liskov',
    'proof liskov application logs hello-liskov',
  ].map((token) => [token, entryRouteGithubPage.indexOf(token)]);
  for (const [token, index] of order) {
    check(index >= 0, `entry route: the GitHub journey omits ${token}`);
  }
  for (let i = 1; i < order.length; i += 1) {
    if (order[i - 1][1] < 0 || order[i][1] < 0) continue;
    check(
      order[i - 1][1] < order[i][1],
      `entry route: "${order[i - 1][0]}" must precede "${order[i][0]}" in the GitHub journey`,
    );
  }
}
check(
  entryRouteGithubPage.includes('uses: proof-computer/liskov-github-actions/.github/workflows/acurast-app.yml@v2'),
  'entry route: the GitHub journey does not call the reusable workflow at @v2',
);
check(
  entryRouteGithubPage.includes(v5StarterManifest.deployment.schedule.duration) &&
    /60-second\s+provider minimum/.test(entryRouteGithubPage),
  'entry route: the GitHub journey does not keep the 60-second provider minimum',
);
check(
  /Publishing in step 6 is the mutation/.test(entryRouteGithubPage) &&
    /A green workflow is a built artifact, not a running Application/.test(entryRouteGithubPage),
  'entry route: the GitHub journey does not separate the spend mutation from a green build',
);
check(
  /service-credits\.md#add-service-credits/.test(entryRouteGithubPage),
  'entry route: the GitHub journey does not state the Service Credit prerequisite',
);

for (const [fileId, required] of Object.entries({
  'get-started/choose-your-path': ['Marketplace', 'GitHub', 'Release-gated v1', 'service-credits.md#add-service-credits'],
  'get-started/set-up-liskov': ['read', 'Available', 'Reserved', 'service-credits.md#add-service-credits', 'change-plan.md'],
  'get-started/marketplace': ['Release-gated v1', 'engineering acceptance', 'not supported customer paths'],
  'marketplace/uptime-prober': ['Release-gated v1', 'engineering acceptance', 'not a supported customer offering'],
  'organizations/service-credits': ['read-only', 'Add funds', 'before tax'],
  'organizations/change-plan': [
    'owner or admin', '**Monthly** or **Annual**', 'before confirming without changing the subscription',
    'provider amounts and effective dates', 'A zero charge is a quoted amount', 'treat it as unknown',
    '**Confirm and pay**', '**Continue to Stripe**', 'active or scheduled', '**Contact support**',
    '**Get a new quote**', '**Retry confirmation**',
  ],
  'get-started/github': ['Manifest V5', 'retained-v5-starter', 'v1.2.4', 'source-binding set', 'Pinned hello-liskov: ipfs://', 'Proof', 'only non-personal organization', 'application execution show'],
  'operate/proof-chain': ['GitHub OIDC', 'policy digest', 'runtime instance'],
  'operate/verify-job-keys': ['Preview', 'per application release', 'many consecutive jobs', '5447854', '5447858', '81eb8a4001c87f381e100cf7bd1013087e300e9f554c91f090997ad629e585ae', 'execution show', jobProvenanceVersion, 'public read', 'If-None-Match', 'label set by publisher'],
  'operate/processors': ['your org', 'whole fleet', 'Enterprise', 'storageBytes', 'read-only', 'not-found', 'Redaction and missing data are not the same state'],
  'troubleshooting/deployment': ['Normal waiting', 'Needs action', 'decision-id', 'processorAtMatchCap', 'authoringFault'],
  'troubleshooting/execution-coverage': [
    'permission withheld',
    'pending launch',
    'unknown submission',
    'ended/unsettled',
    'partial history',
    'selected versus proposed',
    'Quiet is not stalled',
    '96e3f0638d948b24b516ed7713761784ad62c80f',
    '2db522130b314a044f7c50ee530c610d32868b4e',
    '150b7c96d0caa23e757222dd1eb0288db48a368d',
    'incumbent remains selected',
  ],
  'configure/variables': [
    'Manifest V5',
    '"source": "managed"',
    '"source": "literal"',
    '"value": "safe"',
    'Empty strings',
    'application vars list APP_REF',
    'application vars set APP_REF',
    'application vars unset APP_REF',
    'put credentials',
  ],
  'configure/secrets': ['"kind": "environment"', '"kind": "file"', '0.10.40', '0.3.32', '0.3.34', '0.11.1', '0600', 'independently'],
  'troubleshooting/config-bootstrap': ['runtime_bootstrap_customer_secrets_runtime_incompatible', 'runtime_secrets_file_installation'],
  'reference/configuration-precedence': ['Application-managed value', 'process.env', 'Signed runtime bootstrap', 'LISKOV_ORGANIZATION', 'persistent organization'],
  'operate/pause-resume': ['does not force-stop', 'scheduled end'],
  'operate/update': ['successor', 'without mutating'],
  'operate/retire': ['does not stop existing jobs', 'receipt'],
  'build/runtime-sdk': ['Read what Liskov knows about this job', 'application.uid', 'not a portable', 'refreshRuntimeContext'],
  'reference/runtime-sdk': ['LiskovRuntimeContext', 'network.geolocation.status', 'runtime_context_nonce_replayed', 'runtime_context_rate_limited'],
  'reference/capabilities': ['Job runtime context', 'diagnostic readback', 'Release-gated v1', 'Preview', 'Internal', 'Not v1', 'Encrypted JavaScript payload delivery', 'Private customer code inside Cargo images'],
  'reference/cli': ['0.13.0', 'application logs APP_REF', '1–500', 'runtime-ssh', 'exits zero', '--organization', 'organizationContext.sessionDefault', 'ssh APP', 'operator-key', 'withdrawn-key',
    'application vars list APP_REF', 'application vars set APP_REF NAME VALUE', 'application vars unset APP_REF NAME',
    'application verification show APP_REF', 'application verification publish APP_REF', 'application verification unpublish APP_REF'],
  'reference/manifest-v4': ['deprecated_manifest_field', 'profileId', 'sinkName', 'future schema', 'durationMs', '60000', 'maxStartDelayMs', '3600000'],
  'reference/statuses-actions-errors': [
    'processorAtMatchCap',
    'authoringFault',
    'acurast_job_registration_duration_below_minimum',
    'quiet',
    'ended_unsettled',
    'selected',
    'proposed',
  ],
  'configure/logging-diagnostics': ['only logging field needed', 'provisions', 'application logs'],
  'operate/logs-activity': ['application logs', '--deployment', '--job', '--follow', '--from-start', 'Retained log history', 'Free | 24 hours', 'Enterprise | 90 days'],
  'troubleshooting/logs': ['exits zero', 'malformed-response failures'],
  'concepts/trust-boundaries': ['briefly PROOF over TLS', 'Plaintext is not persisted', 'Private source is not private deployed code', 'cache reuse'],
  'build/artifacts-provenance': ['reusable GitHub pin action requires `none`', 'complete path is not supported today'],
  'troubleshooting/account-funding': [
    'Signing in opened a new, empty account',
    'A plan or funding control is unavailable',
    'Service Credit reads disagree',
    'subscription_intent_conflict',
    'subscription_outcome_uncertain',
    'subscription_command_blocked',
    'subscription_mutations_paused',
    'subscription_payment_action_pending',
    'A trial remains',
    'subscription_action_invalid',
    'subscription_interval_invalid',
    'Do not change the inputs under that key',
    'not_a_member',
    'organizationContext.effective',
    'organizationContext.sessionDefault',
  ],
  'troubleshooting/support': ['Never include', 'Application UID', 'runtime-instance ID'],
})) {
  const page = readFileSync(join(docsRoot, `${fileId}.md`), 'utf8');
  for (const token of required) {
    check(page.toLowerCase().includes(token.toLowerCase()), `retrieval audit: ${fileId} omits "${token}"`);
  }
}

for (const [pattern, message] of [
  [/\| Service Credit balance, reservation, and ledger reads \| v1; read-only surfaces/, 'capability matrix omits supported read-only Service Credit surfaces'],
  [/\| Service Credit purchases by card \| v1;/, 'capability matrix omits Service Credit purchases'],
  [/\| Plan changes in the Console \| v1;/, 'capability matrix omits Console plan changes'],
  [/\| Curated first-party Marketplace launch \| Release-gated v1;/, 'capability matrix does not gate Marketplace launch'],
  [/\| Uptime Prober \| Release-gated v1;/, 'capability matrix does not gate Uptime Prober'],
  [/\| Organization-gated processor record in Console \| v1;[^\n]+Enterprise \|/, 'capability matrix omits the released processor record or its Enterprise boundary'],
  // ADR-0338: sign-ups opened on 2026-12-19 when LISKOV_SIGNUP_WAITLIST was
  // turned off. The availability transition must not silently regress.
  [/\| GitHub sign-in; browser-confirmed CLI login \| v1\. \*\*Anyone can create an account\*\*:[^\n]+with no invitation\.[^\n]+\|/, 'capability matrix does not state that anyone can create an account'],
  [/\| Verify a job's signing key, artifact and processor attestation from public Acurast data \| Preview, open to anyone;/, 'capability matrix omits the public job-key verification preview'],
]) {
  check(pattern.test(capabilitiesPage), message);
}

// BKLG-20261121-azof: the preview row names the public read and the publish
// commands, and it stays Preview.
const jobKeyCapabilityRow = capabilitiesPage.split('\n').find((line) => line.startsWith('| Verify a job\'s signing key, artifact and processor attestation from public Acurast data |')) ?? '';
check(jobKeyCapabilityRow.includes('Preview'), 'job-key capability row lost Preview');
for (const token of ['public read', 'application verification show', 'application verification publish', 'application verification unpublish', '`0.20.0`']) {
  check(jobKeyCapabilityRow.includes(token), `job-key capability row omits ${token}`);
}
check(!jobKeyCapabilityRow.includes('serves no public endpoint'), 'job-key capability row still says Liskov serves no public endpoint');
const verificationRows = {};
for (const command of ['application verification show APP_REF', 'application verification publish APP_REF', 'application verification unpublish APP_REF']) {
  const row = cliPage.split('\n').find((line) => line.includes(`\`${command}\``) || line.startsWith(`| \`${command}`)) ?? '';
  check(row.includes('Preview') && row.includes('`0.20.0`'), `CLI page row for ${command} lost Preview or CLI 0.20.0`);
  verificationRows[command] = row;
}
// BKLG-20261121-azof: show is a member read and writes nothing, so the admin
// and dry-run rules belong on the two mutation rows only.
for (const command of ['application verification publish APP_REF', 'application verification unpublish APP_REF']) {
  const row = verificationRows[command];
  check(row.includes('Organization admin only'), `CLI page row for ${command} omits the verification admin rule`);
  check(row.includes('Without `--yes` it is a dry run'), `CLI page row for ${command} omits the verification dry-run rule`);
}
const publishRow = verificationRows['application verification publish APP_REF'];
const unpublishRow = verificationRows['application verification unpublish APP_REF'];
// BKLG-20261121-azof: republish keeps the handle (liskov-rs 1843d1ec
// change_publication; CLI 0.20.0 formatPreview). A new handle follows unpublish.
check(
  publishRow.includes('the handle and link stay the same') &&
    publishRow.includes('only the label can change') &&
    !publishRow.includes('gives a new handle') &&
    !publishRow.includes('stops working'),
  'CLI page publish row says republishing replaces the public link',
);
check(
  unpublishRow.includes('Publishing again after `unpublish` gives a new handle and a new link'),
  'CLI page unpublish row omits the new handle after unpublish',
);

const planChangeContract = JSON.parse(readFileSync(join(root, 'fixtures/liskov-plan-change-contract.json'), 'utf8'));
check(planChangeContract.schema === 'proof.liskov.docs-plan-change-contract.v1' &&
  planChangeContract.decision === 'ADR-0142' &&
  planChangeContract.availability === 'v1' &&
  /^[0-9a-f]{40}$/u.test(planChangeContract.rolloutEvidence?.liskovRsCommit ?? '') &&
  planChangeContract.rolloutEvidence.observedOn === '2026-12-20',
  'plan-change source map must pin its production evidence');
for (const [packet, repo] of [
  ['BKLG-20260926-7vk0', 'liskov-rs'], ['BKLG-20260926-ubwu', 'liskov-rs'],
  ['BKLG-20260926-7lg2', 'liskov-ui'], ['BKLG-20260926-80y2', 'liskov-ui'],
]) {
  const owner = planChangeContract.prerequisites?.[packet];
  check(owner?.repo === repo && /^[0-9a-f]{40}$/u.test(owner.commit),
    `plan-change source map must pin the ${packet} merge revision in ${repo}`);
}
const {preview: planPreview, confirm: planConfirm} = planChangeContract.api;
const reviewedFields = ['target', 'quoteDigest', 'idempotencyKey'];
check(planChangeContract.consolePath === '/settings/account/change-plan' &&
  planPreview.route === 'POST /api/organizations/:orgId/billing/subscription/preview' &&
  planConfirm.route === 'POST /api/organizations/:orgId/billing/subscription/confirm',
  'plan-change source map must pin the Console page and both API routes');
check(JSON.stringify(planPreview.requestFields) === JSON.stringify(['planId', 'interval']) &&
  reviewedFields.every((field) => planPreview.responseFields.includes(field)) &&
  JSON.stringify(planConfirm.requestFields) === JSON.stringify([...reviewedFields, 'acknowledgement']),
  'plan-change confirmation must bind the reviewed target, digest, and replay key');

// BKLG-20261013-usew extends k3fe (ADR-0062): both new V4 imports and
// publications are withdrawn. Keep the capability rows and the reused
// refusal code explicit, and preserve the stored-record references.
check(
  capabilitiesPage.includes('| Manifest V4 publication | Closed'),
  'capability matrix does not close Manifest V4 publication',
);
check(
  /\| Manifest V4 draft import \| Closed\b/.test(capabilitiesPage),
  'capability matrix does not close Manifest V4 draft import',
);
check(
  /\| `v4_publication_disabled` \|[^\n]*imports[^\n]*publications[^\n]*refused/.test(statusesActionsErrorsPage),
  'error reference must name refused V4 imports and publications in the v4_publication_disabled row',
);
check(
  /\| `first_window_short_before_until` \|[^\n]*[Ww]arning[^\n]*publicationNotices/.test(statusesActionsErrorsPage),
  'error reference must list the near-until publication warning (BKLG-20261112-9l6l)',
);
for (const fileId of ['build/manifest-v4', 'reference/manifest-v4']) {
  const opening = readFileSync(join(docsRoot, `${fileId}.md`), 'utf8').split('\n## ')[0];
  check(/V4 import(?:s| or publication)/.test(opening) && opening.includes('refused') && opening.includes('v4_publication_disabled'),
    `${fileId} must open with the V4 import and publication refusal`);
}
check(!existsSync(join(root, '.github/workflows/liskov-runtime-image-smoke.yml')),
  'the retired V4 runtime-image upload smoke workflow must stay deleted');
// Q-20261011-a4vv (answer A; liskov-rs #1635): a confirmed repository repoint
// republishes the manifest, so it is a fourth refused V4 publication surface.
// The withdrawal notice, the error row and the command's own reference row
// must each name it; the preview is not refused and must not be described so.
const flatPage = (...segments) => readFileSync(join(docsRoot, ...segments), 'utf8').replace(/\s+/g, ' ');
const v4RepointNotice = flatPage('build', 'validate-import-publish.md');
check(
  v4RepointNotice.includes('A confirmed `proof liskov application set-repository APP_REF OWNER/REPO --yes` is refused with the same code') &&
    v4RepointNotice.includes('and changes nothing'),
  'V4 publication notice does not say a confirmed set-repository is refused for a Manifest V4 Application',
);
check(
  v4RepointNotice.includes('the preview without `--yes` still answers'),
  'V4 publication notice no longer says the set-repository preview still answers',
);
check(
  /\| `v4_publication_disabled` \|[^\n]*`application set-repository --yes`[^\n]*changes nothing/.test(statusesActionsErrorsPage),
  'error reference: v4_publication_disabled omits the refused confirmed repository change',
);
check(
  /\| `application set-repository APP_REF OWNER\/REPO` \| Preview by default;[^\n]*refused with `v4_publication_disabled`/.test(
    readFileSync(join(docsRoot, 'reference', 'cli.md'), 'utf8'),
  ),
  'CLI reference: set-repository row omits the Manifest V4 refusal',
);
check(
  flatPage('troubleshooting', 'build-publish.md')
    .includes('confirmed `application set-repository --yes` on such an Application returns the same code'),
  'troubleshooting: v4_publication_disabled omits the refused confirmed repository change',
);
// Prevent the withdrawn authoring/import recipes from returning anywhere in
// the public docs; the two historical V4 reference pages stay readable.
for (const file of files) {
  const page = readFileSync(file, 'utf8');
  for (const phrase of ['only public authoring version', 'rollout-gated by organization', 'remains rollout-gated',
    'author manifest v4', 'keeps the v4 import', 'can still be imported']) {
    check(
      !page.toLowerCase().includes(phrase),
      `${idFor(file)} still offers a withdrawn Manifest V4 authoring path ("${phrase}")`,
    );
  }
  if (!['build/manifest-v4', 'reference/manifest-v4'].includes(idFor(file))) {
    const snippets = [...page.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map((match) => match[1]);
    check(!snippets.some((snippet) => /^\s*proof liskov application (?:import|publish)\b/m.test(snippet)),
      `${idFor(file)} still teaches a withdrawn V4 import/publication command`);
  }
}

// ADR-0338: sign-ups are open. No page may send a new visitor to the retired
// wait-list form or tell them an account needs an invitation.
for (const file of walk(docsRoot).filter((path) => path.endsWith('.md'))) {
  const page = readFileSync(file, 'utf8');
  check(!/typeform\.com|wait-list|New accounts are invitation-only|Creating a new (?:Liskov )?account (?:requires an invitation|is invitation-only)/i.test(page),
    `open sign-ups: ${idFor(file)} still sends new visitors to the wait-list`);
}
check(readFileSync(join(docsRoot, 'get-started/set-up-liskov.md'), 'utf8').includes('Anyone can create a Liskov account.'),
  'open sign-ups: the setup page does not say anyone can create an account');

// BKLG-20260926-7mtu: Activity event detail, its canonical link, the
// originating-feed pager, Range, and the context column are merged in owner
// source but not accepted on the deployed Console. The capability row pins the
// merged owner revisions and stays release-gated until the launch acceptance
// (BKLG-20260926-d8pf) records the deployed check; only that record may promote it.
const ACTIVITY_DETAIL_CONSOLE_SOURCE = 'd51724df1c83846ebdf391d88cd930bc33bbd1cd';
const ACTIVITY_EVENT_READ_API_SOURCE = 'adedc6dff4bba0ea6f4f52ec97f8783010e2b3d9';
const activityDetailRow = capabilitiesPage.split('\n')
  .find((line) => line.startsWith('| Console Activity event detail, shareable event link, previous/next, Range picker, and event context |'));
check(
  activityDetailRow?.includes('| Release-gated v1;')
    && activityDetailRow.includes(ACTIVITY_DETAIL_CONSOLE_SOURCE)
    && activityDetailRow.includes(ACTIVITY_EVENT_READ_API_SOURCE),
  'capability matrix must keep Activity event detail release-gated with its pinned owner revisions',
);
const logsActivityPage = readFileSync(join(docsRoot, 'operate', 'logs-activity.md'), 'utf8');
check(
  /:::danger\[Release-gated\][\s\S]*event detail[\s\S]*release-gated v1[\s\S]*\.\.\/reference\/capabilities\.md[\s\S]*?:::/i.test(logsActivityPage),
  'logs-activity page must keep the Activity event detail path under a release-gated notice',
);
for (const token of [
  '/activity/EVENT_ID?org=ORGANIZATION_ID',
  '**Copy link**',
  '**Copied** only after',
  '**Previous** (`k`) and **Next** (`j`)',
  'substitutes a different feed',
  '**Last 7 days** (the default)',
  '**All time**',
  'It is not complete history.',
  'A zero balance shows as zero.',
  'changes nothing and spends nothing',
]) {
  check(logsActivityPage.includes(token), `logs-activity Activity detail path omits "${token}"`);
}
// The released CLI read keeps its existing recipe beside the new Console path.
check(
  logsActivityPage.includes('proof liskov application activity APPLICATION_ID \\\n  --limit 50 \\\n  --json'),
  'logs-activity page lost the bounded CLI activity recipe',
);
// A release-gated path stays out of every first-use promise.
for (const file of readdirSync(join(docsRoot, 'get-started')).filter((name) => name.endsWith('.md'))) {
  const page = readFileSync(join(docsRoot, 'get-started', file), 'utf8');
  check(
    !page.includes('/activity/EVENT_ID') && !/\*\*Copy link\*\*/.test(page),
    `get-started/${file} promises the release-gated Activity event detail path`,
  );
}

const policySkillPage = readFileSync(join(docsRoot, 'build', 'policy-skill.md'), 'utf8');
check(
  policySkillPage.includes('git tag `v1.0.0`')
    && policySkillPage.includes('proof liskov application manifest validate --file PATH --json --no-analytics')
    && policySkillPage.includes('does not publish, deploy, reserve, or charge')
    && policySkillPage.includes('schemaVersion` `6`'),
  'policy skill guide must name release v1.0.0, the local validate command, and the V5 boundary',
);
check(
  capabilitiesPage.includes('| Local V5 manifest drafting with the liskov-policy skill | v1 authoring aid at skill release `1.0.0`'),
  'capabilities must classify the liskov-policy skill as local V5 drafting',
);

for (const command of [
  'proof liskov login',
  'proof liskov whoami',
  'proof liskov organization use',
  'proof liskov application manifest validate',
  'proof liskov application create',
  'proof liskov application source-binding set',
  'proof liskov application policy publish',
  'proof liskov application status',
  'proof liskov application action-plan',
  'proof liskov application logs',
  'proof liskov application pause',
  'proof liskov application resume',
  'proof liskov application retire',
]) {
  check(combined.includes(command), `public command audit: missing ${command}`);
}

for (const token of ['?order=stable', '?order=time', '?order=job', '#slot-1:g3', 'Job identity not reported', 'Load more', 'Show loaded history', 'Evidence unavailable', '$0.000902', 'stale']) {
  check(deploymentsPage.includes(token), `Deployments operating guide omits released contract: ${token}`);
}

// BKLG-20261002-rwpj — the Console writes Service Credits by the Money rule
// (liskov-ui PRs 238, 239, 240): stored to the micro-dollar; a summary to the
// cent, or exactly when it is under a cent; one execution, ledger row, hold or
// per-job price exactly, to six decimals; never a non-zero amount as $0.00. The
// four-decimal example is retired and must not return.
const amountsAnchor = 'service-credits.md#how-amounts-are-written';
check(serviceCreditsPage.includes('## How amounts are written')
  && serviceCreditsPage.includes('to the micro-dollar')
  && /written\s+exactly,\s+to\s+six\s+decimals/.test(serviceCreditsPage)
  && serviceCreditsPage.includes('A column of amounts in a table takes one precision')
  && serviceCreditsPage.includes('A non-zero amount is never written as $0.00')
  && serviceCreditsPage.includes('](#how-amounts-are-written)'),
  'Service Credits page must state how amounts are written (BKLG-20261002-rwpj)');
for (const [label, page] of [
  ['Deployments operating guide', deploymentsPage],
  ['Spend guide', readFileSync(join(docsRoot, 'organizations', 'spend-analysis.md'), 'utf8')],
  ['Retire guide', readFileSync(join(docsRoot, 'operate', 'retire.md'), 'utf8')],
]) {
  check(page.includes(amountsAnchor), `${label} must link to How amounts are written (BKLG-20261002-rwpj)`);
}
for (const file of files) {
  check(!readFileSync(file, 'utf8').includes('$0.0008'),
    `${idFor(file)}: the retired four-decimal amount $0.0008 must not return (BKLG-20261002-rwpj)`);
}

// BKLG-20260922-kmc0 — the unlisted Billing Spend guide, prepared from the
// spendHistory block liskov-rs PR 1045 serves on the organization billing read
// and the Console page BKLG-20260922-ufrz builds. It stays Not released (the
// unlisted loop above pins the notice and the sidebar) until the release
// verification promotes it; nothing public may link to it or classify it first.
const spendAnalysisId = 'organizations/spend-analysis';
const spendAnalysisPage = readFileSync(join(docsRoot, `${spendAnalysisId}.md`), 'utf8');
for (const file of files) {
  if (idFor(file) === spendAnalysisId) continue;
  check(!readFileSync(file, 'utf8').includes('spend-analysis'), `${idFor(file)}: links the unreleased Billing Spend guide`);
}
check(!readFileSync(join(root, 'src', 'pages', 'index.tsx'), 'utf8').includes('spend-analysis'), 'landing page links the unreleased Billing Spend guide');
check(!/spend-analysis|Billing Spend|\*\*Spend\*\* page/.test(capabilitiesPage), 'capabilities classifies the Billing Spend page before its release verification');
for (const [token, meaning] of [
  // Path: a Billing child, not a new section.
  ['open **Billing & funding**, then **Spend**', 'the path through Billing'],
  ['`/settings/billing/spend`', 'the Console route'],
  // Ranges: whole UTC days, the partial present day, cut from 90 served days.
  ['**7 days**, **30 days**, or **90 days**', 'the three ranges'],
  ['**UTC days**', 'the UTC day basis'],
  ['**Today is partial.**', 'the partial present day'],
  ['Exactly 90 entries, oldest first', 'the 90 served days'],
  // Consumption kinds, each tied to its ledger kind.
  ['| **Compute** | `deploy_spend` |', 'Compute as deploy_spend'],
  ['| **Deployment fee** | `deployment_fee` |', 'Deployment fee as deployment_fee'],
  ['| **Platform usage** | `usage_charge` |', 'Platform usage as usage_charge'],
  // Reserves are held, not charged spend.
  ['It is held, not charged.', 'a reserve is not spend'],
  ['**Top-ups, refunds, and plan invoices.**', 'the excluded ledger rows'],
  // Forecasts are estimates, never invoices, and absent without history.
  ['Neither is an invoice, a quote, a limit, or a promise.', 'runway and daily average are estimates'],
  ['fewer than seven days of counted', 'the history threshold'],
  ['`insufficient_history`', 'the insufficient-history absence'],
  ['`no_current_period`', 'the no-current-period absence'],
  ['Liskov never stores it, never\nbills it', 'the projection is never billed'],
  ['**current billing period**', 'Spend by application stays the current period'],
  // Absent and error states stay apart; unknown never becomes zero.
  ['- **No spend.** Every day is present and zero.', 'the zero-spend state'],
  ['- **Not enough history.**', 'the insufficient-history state'],
  ['- **The read failed.**', 'the read-error state'],
  ['It does not show zeros in their place', 'unknown is not drawn as zero'],
]) {
  check(spendAnalysisPage.includes(token), `Billing Spend guide omits ${meaning}: ${token}`);
}
for (const [pattern, claim] of [
  [/\bSpend\b(?:\*\*)?(?: page)? is (?:now )?(?:available|released|live)\b/i, 'a production availability claim'],
  [/forecast band|daily cap|escrow/i, 'an unagreed forecast, cap or escrow series'],
]) {
  const prose = spendAnalysisPage.replace('Spend does not draw a forecast band, a daily cap, or a chart of\nheld reserves.', '');
  check(!pattern.test(prose), `Billing Spend guide makes ${claim}: ${pattern}`);
}

// BKLG-20260923-5y9y — the unlisted Compute guide, prepared from the committed
// Compute route vectors (liskov-rs crates/liskov-control-plane-api/vectors/
// compute_{summary,feasibility,errors}.json at 62b34f9a73c20c174131a2c98012007b897316f0,
// served by PR 1077, BKLG-20260923-7t1d). It stays Not released (the unlisted
// loop above pins the notice and the sidebar) until BKLG-20260922-j7nu verifies
// the deployed path; nothing public may link to it or classify it first.
// BKLG-20261008-70dd / ADR-0211 updates counts and naming to the released
// liskov-rs PRs 1534/1555 and liskov-ui PRs 273/276. The separate release gate
// above remains in place.
const computeGuideId = 'organizations/compute';
const computeGuidePage = readFileSync(join(docsRoot, `${computeGuideId}.md`), 'utf8');
for (const file of files) {
  if (idFor(file) === computeGuideId) continue;
  check(!/organizations\/compute\b|\(\.\/compute\.md|\/compute\.md/.test(readFileSync(file, 'utf8')), `${idFor(file)}: links the unreleased Compute guide`);
}
check(!/organizations\/compute\b|compute\.md|['"]\/compute/.test(readFileSync(join(root, 'src', 'pages', 'index.tsx'), 'utf8')), 'landing page links the unreleased Compute guide');
check(!/organizations\/compute\b|compute\.md|\*\*Compute\*\* page|placement check/i.test(capabilitiesPage), 'capabilities classifies the Compute page before its release verification');
for (const [token, meaning] of [
  // Path and access: network-wide counts behind a signed-in membership.
  ['open **Compute** in the navigation', 'the Console path'],
  ['`/compute`, and the placement check at `/compute/placement`', 'the Console routes'],
  ['every\norganization sees the same counts', 'counts describe the network, not the organization'],
  // Counts, never inventory: every measured count is exact, unavailable is not zero.
  ['never shows a\nprocessor or manager identifier', 'no inventory'],
  ['Every figure is one of two states.', 'the two count states'],
  ['| A number | `exact` | The exact count, from **zero** up. |', 'exact counts at any size'],
  ['| **Unavailable** | `unavailable` | The source could not measure it. This is not zero. |', 'unavailable is not zero'],
  ['**Zero is shown as zero.**', 'zero stays zero'],
  ['Every figure is exact, so figures that partition a total add up to it.', 'exact partitions add up'],
  ['the **median** of the known values, whenever at least one processor reported', 'medians at any measured count'],
  ['Every maker, chip family and model is named with its count, however few', 'named device values at any count'],
  ['Each device panel returns at most its 300 largest named values.', 'the device list size bound'],
  ['Values past\nthat size limit, or values the read cannot name, are counted in **other**.', 'the counted device remainder'],
  ['**Show all**\nreveals the rest of the names returned by the read, each with its count.', 'the named long tail'],
  ['Every country is named with its count.', 'named countries at any count'],
  ["Every internet provider in Liskov's reviewed catalogue is named with its\ncount, at any count", 'catalogued provider naming at any count'],
  ["A network not in Liskov's catalogue is counted by size in a\nband, with an exact count, and is not named.", 'uncatalogued networks counted by size'],
  // Upper bounds with placement headroom, and only the supported V5 fields.
  ['They are **upper bounds** on what is\nplaceable', 'reported capability as an upper bound'],
  ['at least 10%\nmore than it', 'memory and storage headroom'],
  ['at least 50% more', 'CPU score headroom'],
  ['| Memory | `deployment.placement.minimums.memory` |', 'the memory minimum'],
  ['| Storage | `deployment.placement.minimums.storage` |', 'the storage minimum'],
  ['| Single-core score | `deployment.placement.minimums.cpuSingleCoreScore` |', 'the single-core minimum'],
  ['| Multi-core score | `deployment.placement.minimums.cpuMultiCoreScore` |', 'the multi-core minimum'],
  ['| Runtime | `runtime.kind` |', 'the runtime kind'],
  ['| Jobs | `deployment.jobs` | 1–256; one if you leave it out', 'the jobs default'],
  // Missing, stale and conflicting sources stay distinct.
  ['| `projection_missing` |', 'the missing projection'],
  ['| `source_not_built` |', 'the unbuilt source'],
  ['| `no_measured_basis` |', 'the unmeasured basis'],
  ['| `source_conflict` |', 'conflicting facts'],
  ['| `not_served` |', 'the unserved panel'],
  ['- **Stale** — the last observation is older than expected', 'the stale state'],
  ['An unavailable\npanel shows no figures at all, never zeros.', 'an unavailable panel draws no zeros'],
  ['- **The read failed.**', 'the read-error state'],
  ['It does not show zeros in their place.', 'a failed read is not zero'],
  // Observed liveness, not inferred reliability.
  ['**observed** heartbeating', 'observed heartbeats'],
  ['It does not infer missed heartbeats', 'no inferred missed heartbeats'],
  ['is **unavailable**, not zero', 'an uncovered hour is not zero'],
  // Located-only geography, and no country or manager control in V5.
  ['**only processors Liskov has already located**', 'located-only geography'],
  ['**of the located**, never of the whole network', 'shares of the located'],
  ['never extrapolates', 'no extrapolation'],
  ['they are not enabled by these\nV5 pages', 'country and manager controls not enabled'],
  ['| `unsupported_in_v5` |', 'the V6 control refusal'],
  ['| `unsupported_selector` |', 'the processor selector refusal'],
  // Occupancy: absent is not zero capacity.
  ['**Absent occupancy is not zero capacity**', 'absent occupancy'],
  // Memory sizing, one workload per device, no speed claim.
  ['**one workload of\n  that size per device**', 'one workload per device'],
  ['It is **not a CPU-speed claim**', 'no CPU-speed claim'],
  ["Liskov applies placement's 1.1× headroom and compares\nthe result with the device's advertised total memory. No device reserve is\nsubtracted.", 'sizing uses advertised total memory with placement headroom and no reserve'],
  // Final JIT stays the allocation authority.
  ['The answer is **advisory**. It is an upper bound', 'feasibility is advisory'],
  ['**final placement at launch** is what assigns a processor', 'final JIT authority'],
  ['whenever any criterion removes a processor', 'the tightest criterion is named'],
  ['every measured count is exact, including one\nor zero', 'exact placement counts at any size'],
  ['A positive\nresult is not a promise', 'no placement promise'],
  ['`{"state":"exact","count":N}` for any count from zero up, or as a bare\n`{"state":"unavailable"}`', 'the two served count wire shapes'],
  ['`compute_summary_v1`', 'the summary schema'],
  ['`compute_feasibility_v1`', 'the feasibility schema'],
]) {
  check(computeGuidePage.includes(token), `Compute guide omits ${meaning}: ${token}`);
}
for (const [pattern, claim] of [
  [/fewer[ -]than[ -]20|20 or more|at least 20|\bsuppressed\b|\bwithheld\b|hidden count/i, 'a retired count or naming restriction'],
  [/do not subtract|worked out by subtraction/i, 'the withdrawn subtraction rule'],
  [/\bmeasured\s+(?:(?:device|memory)\s+)*reserve\b/i, 'a measured reserve requirement for sizing'],
  [/\b(?:Compute|placement check)\b(?:\*\*)?(?: page)? (?:is|are) (?:now )?(?:available|released|live)\b/i, 'a production availability claim'],
  [/processor(?:Id)?s?\s*[:=]\s*["'`]?0x|\b[1-9]\d{2,}\s+(?:processors|devices|phones)\b/i, 'a processor inventory or sample count'],
  [/\b(?:t4g|EC2|equivalent to)\b/i, 'a cloud-instance speed equivalence'],
  [/\bprobe\b|\bproof liskov (?:admin|platform)\b|\bSQL\b|\bre-?run the (?:projection|ingest)/i, 'a probe or operator repair instruction'],
]) {
  check(!pattern.test(computeGuidePage), `Compute guide makes ${claim}: ${pattern}`);
}

// BKLG-20260923-v8en — the unlisted Google sign-in and invitation guide,
// prepared from ADR-0155 and the merged Google packets (liskov-rs d3ef06f8:
// PRs 1060, 1070, 1087; liskov-ui f8205a8: PRs 178, 189). It stays Not released
// (the unlisted loop above pins the notice and the sidebar) until
// BKLG-20260921-spd9 verifies the deployed path with production evidence and a
// legal disposition; nothing public may link to it, classify it, or describe
// Google sign-in first.
const googleGuideId = 'get-started/google-sign-in';
const googleGuideFile = join(docsRoot, `${googleGuideId}.md`);
const googleGuidePage = existsSync(googleGuideFile) ? readFileSync(googleGuideFile, 'utf8') : '';
const googleSignInClaim = /sign(?:ing)? in with Google|Google sign-in|(?:Continue|Accept) with Google|Google account/i;
for (const file of files) {
  const id = idFor(file);
  if (id === googleGuideId) continue;
  const content = readFileSync(file, 'utf8');
  check(!/get-started\/google-sign-in\b|google-sign-in\.md/.test(content), `${id}: links the unreleased Google sign-in guide`);
  check(!googleSignInClaim.test(content), `${id}: describes Google sign-in before its release verification`);
}
check(!/google-sign-in/.test(readFileSync(join(root, 'src', 'pages', 'index.tsx'), 'utf8')), 'landing page links the unreleased Google sign-in guide');
// BKLG-20261121-q47r: the job-key preview row names Google's attestation roots.
// That is not a sign-in claim. Sign-in classification stays forbidden.
check(!googleSignInClaim.test(capabilitiesPage), 'capabilities classifies Google sign-in before its release verification');
for (const [token, meaning] of [
  // ADR-0155 §1: the verified mailbox is the native account the email link reaches.
  ['**the same account**', 'Google and the email link reach one account'],
  ['Your Liskov account is your email address.', 'the mailbox is the account'],
  ['**without regard to capital letters**, and nothing\n  else.', 'case normalisation only'],
  ['are **three different\n  accounts** here', 'no Gmail dot or + canonicalisation'],
  ['Google must have **confirmed** the address.', 'email_verified is required'],
  ['reaches the account for the new address, not the old one', 'a changed Google address is another account'],
  // ADR-0155 §3 and §6: GitHub stays separate; Google confers no repository access.
  ['**two separate\naccounts**', 'GitHub is a separate account'],
  ['Liskov never merges or links the two, and never tells you that another\n  account exists.', 'no merge, link or disclosure'],
  ['**A Google sign-in grants no GitHub repository access.**', 'no repository access'],
  ['Signing in with Google does not change which actions need GitHub.', 'GitHub-gated actions unchanged'],
  // The agreed sign-in page (liskov-ui PR 178) and the hjxz flow.
  ['**Continue with Google**', 'the sign-in control'],
  ['**Google login not configured** or **Google login\nunavailable**', 'the unconfigured and unavailable states'],
  ['> We couldn\'t sign you in. Try again, or use another way to sign in.', 'the generic failure copy'],
  ['> Google didn\'t confirm an email address for this account. Use the magic link instead.', 'the unverified-email copy'],
  ['so it never says whether an\naccount exists', 'failure never discloses an account'],
  ['Finish within 10 minutes, in the same browser you started in.', 'the flow lifetime and browser binding'],
  ['Signing in never spends Service Credits.', 'no spend'],
  // ADR-0155 §4: the wait-list treats Google exactly as email.
  ['A Google sign-in is admitted exactly as an email sign-in is.', 'wait-list parity'],
  ['Sign-ups are open:', 'open sign-ups'],
  ['Google with the same\naddress opens that account.', 'a returning mailbox reaches its existing account'],
  // ADR-0155 §5 and the invitation page (liskov-rs PR 1087, liskov-ui PR 189).
  ['A GitHub\n  sign-in proves no email address, so it cannot accept an invitation sent to\n  one.', 'GitHub cannot accept an email invitation'],
  ['**An invitation sent to a GitHub account** is accepted with GitHub', 'the GitHub-login invitation is unchanged'],
  ['**Accept with Google**', 'the invitation control'],
  ['**Sign in as that address to accept it.**', 'the mailbox refusal'],
  ['the invitation stays usable by\nthe person it was sent to', 'a refused link stays redeemable'],
  ['**This invitation has already been used, so it cannot seat anyone again.**', 'the 409 state'],
  ['**This invitation has expired.**', 'the 410 state'],
  ['no other organization and no GitHub repository\naccess', 'acceptance grants only the role'],
]) {
  check(googleGuidePage.includes(token), `Google sign-in guide omits ${meaning}: ${token}`);
}
for (const [pattern, claim] of [
  [/\bGoogle\b[^.\n]*\b(?:is|are) (?:now )?(?:available|released|live)\b/i, 'a production availability claim'],
  [/\b(?:automatically|will|we) (?:merge|link|join|combine)\b|\b(?:merged|linked) (?:with|to) your GitHub/i, 'an account merge or link'],
  [/\bGoogle\b[^.\n]*\b(?:grants?|gives?) (?:you )?(?:GitHub )?(?:repository|repo) access/i, 'a repository-access grant'],
  [/\b(?:ignores?|removes?|strips?) (?:the )?(?:dots|`?\+`? suffix)/i, 'Gmail address canonicalisation'],
  [/\bDecline\b/i, 'the undecided Decline invitation control'],
  [/\bno seat\b|\bseat (?:limit|allowance)\b/i, 'a seat refusal the accept route does not have'],
  [/invite_email_mismatch|invite_not_for_you|LISKOV_GOOGLE_|\/api\/auth\/google|platform admin/i, 'a server code, operator setting or internal route'],
]) {
  check(!pattern.test(googleGuidePage), `Google sign-in guide makes ${claim}: ${pattern}`);
}

// BKLG-20260922-1g4v — the unlisted Console New application guide, prepared
// from the merged flow (liskov-ui a81b49c: PRs 164, 213, 214 for npfa, 3cf4,
// uceq) over the liskov-rs reads lel3, m2vp and m59i and the existing
// identity-only POST /api/applications. It stays Not released (the unlisted
// loop above pins the notice and the sidebar) until BKLG-20260624-8s1v records
// the deployed flow and folds it into get-started/github; until then nothing
// public may link to it or describe the Console flow, and the GitHub guide
// stays the supported own-repository path.
const consoleAppGuideId = 'get-started/console-application';
const consoleAppGuideFile = join(docsRoot, `${consoleAppGuideId}.md`);
const consoleAppGuidePage = existsSync(consoleAppGuideFile) ? readFileSync(consoleAppGuideFile, 'utf8') : '';
// BKLG-20261111-p5f2: the Dashboard control opens GitHub. The repository-step
// rows still send the reader to the Console status page.
check(
  consoleAppGuidePage.includes('**Connect GitHub ↗**')
    && consoleAppGuidePage.includes('github.com/apps/liskov-by-proof')
    && !/github\.com\/apps\/liskov-by-proof\//.test(consoleAppGuidePage)
    && /GitHub returns you to the Console's GitHub App page/.test(consoleAppGuidePage),
  'Console New application guide: Dashboard Connect GitHub must open the public GitHub App and return to the Console GitHub App page',
);
check(
  consoleAppGuidePage.includes('**Connect GitHub →**')
    && consoleAppGuidePage.includes('**Manage the GitHub integration →**'),
  'Console New application guide: the repository-step rows still point at the Console status page',
);
for (const file of files) {
  const id = idFor(file);
  if (id === consoleAppGuideId) continue;
  const content = readFileSync(file, 'utf8');
  check(!/get-started\/console-application\b|console-application\.md/.test(content), `${id}: links the unreleased Console New application guide`);
  check(!/\bNew application\b|\/applications\/new\b|Create this application/.test(content), `${id}: describes the Console New application flow before its release verification`);
}
check(!/console-application/.test(readFileSync(join(root, 'src', 'pages', 'index.tsx'), 'utf8')), 'landing page links the unreleased Console New application guide');
check(!/New application|console-application/.test(capabilitiesPage), 'capabilities classifies the Console New application flow before its release verification');
for (const [token, meaning] of [
  // The release gate: the CLI + Actions guide stays authoritative.
  ['[Deploy from GitHub](./github.md) — the CLI and GitHub Actions — is\nthe supported way', 'the GitHub guide stays the supported path'],
  // The implemented route and steps (liskov-ui newApplication.ts, dashboardView.ts).
  ['`https://console.liskov.proof.computer/applications/new`', 'the implemented route'],
  ['under **Your first application**, choose **New\n   application**', 'the Dashboard entry'],
  ['**Repository**, **Policy**, and **Confirm**', 'the three steps'],
  ['**Continue to policies →**', 'the repository step action'],
  ['There\n   is no branch list: type the name exactly.', 'the free-text base branch'],
  ['**Review this application →**', 'the policy step action'],
  ['**Create this application**', 'the create control'],
  // One source, one commit (m2vp discovery, m59i summary, 409 github_ref_commit_mismatch).
  ['Liskov resolves the branch to **one\ncommit**', 'discovery reads one commit'],
  ['comes from the **exact commit** step 2\nscanned', 'the summary is bound to the scanned commit'],
  ['**has changed since you chose this policy. Review it again before\ncreating the application.**', 'the moved-branch state'],
  // Summary states: valid, invalid, unsupported; nothing computed in the browser.
  ["Liskov's validator produces this\nsummary on the server; the Console does not compute it.", 'the server-owned summary'],
  ['**This policy is not valid, so it cannot create an application.**', 'the invalid state'],
  ["**Liskov cannot create an application from this policy's schema**", 'the unsupported state'],
  ['Only retained V5 creates an\n  Application here.', 'V5 only'],
  // Discovery states: already imported, no policy, add-a-policy with the released skill.
  ['| **Already imported** |', 'the already-imported state'],
  ['**No application policy\nfound**', 'the no-policy state'],
  ['**Add a policy in your\n   repository**', 'the add-a-policy page'],
  ['[liskov-policy skill](../build/policy-skill.md)', 'the released policy skill (v8jb)'],
  ["**I've added a policy — scan again →**", 'the scan-again action'],
  // Creating an identity is not publishing or spending (uceq; POST /api/applications).
  ['**Creating spends nothing**', 'creation spends nothing'],
  ['Creating an Application is not publishing it.', 'creation is not publication'],
  ['A second click sends nothing: one request is made.', 'one in-flight create'],
  ['**now has an identity.\nPublish the reviewed policy before deploying.**', 'the created state'],
  ['**The application was not created.**', 'the refused-create state'],
  ["**Liskov's answer could not be read. Check Applications\nbefore trying again.**", 'the unreadable-answer state'],
  ['**Publishing is the step that spends.**', 'publication is the spend'],
  ['[step 4](./github.md#4-create-the-application-and-bind-its-source)', 'the next step on the GitHub guide'],
]) {
  check(consoleAppGuidePage.includes(token), `Console New application guide omits ${meaning}: ${token}`);
}
for (const [pattern, claim] of [
  [/\b(?:New application|Console flow)\b[^.\n]*\b(?:is|are) (?:now )?(?:available|released|live)\b/i, 'a production availability claim'],
  [/\bcreat(?:e|es|ing)\b[^.\n]*\b(?:publishes|deploys|launches|starts a (?:job|deployment)|reserves|charges)\b/i, 'creation that publishes, launches or spends'],
  [/\b(?:automatically|auto-?)(?:publish|resume|deploy|launch)/i, 'an automatic publish, resume or launch'],
  [/\bbranch (?:list|picker|dropdown) (?:shows|lists)\b/i, 'a branch list the flow does not draw'],
  [/github_ref_commit_mismatch|\/api\/policy-sources|\/api\/applications\b|application\.import|policy\.source\.preview/i, 'a server code or internal route'],
]) {
  check(!pattern.test(consoleAppGuidePage), `Console New application guide makes ${claim}: ${pattern}`);
}

check(!/(?:liskov-runtime-js#v|\bSDK `?v?)0\.3\.(?:1?[0-9]|2[0-7])\b/.test(combined),
  'public docs name a runtime SDK release that cannot read the current bootstrap');
check(buildRuntimeSdkPage.includes('liskov-runtime-js#v0.3.38'), 'runtime SDK build page omits the supported SDK pin');
check(combined.includes('v0.3.38') && combined.includes('signed runtime-env fallback'),
  'runtime reference omits the released JavaScript signed fallback');

// BKLG-20261006-hlgm / ADR-0183. Released SDK v0.3.38 is not
// production diagnostic acceptance: context remains release-gated until 9xxm.
const runtimeContextSdkPin = 'github:proof-computer/liskov-runtime-js#v0.3.38';
const runtimeContextSdkCommit = 'f3cd9d4748900ed570f76d2d25cea1676a4b3464';
const runtimeSdkReferencePage = readFileSync(join(docsRoot, 'reference/runtime-sdk.md'), 'utf8');

// BKLG-20261122-t0lw: V5 cooperative stop and scheduled-end charges.
for (const page of [
  'reference/manifest-v5.md',
  'configure/schedules-updates.md',
  'operate/update.md',
  'build/manifest-v5.md',
]) {
  const content = flatPage(page);
  check(!content.includes('until the new runtime is ready'),
    `${page}: describes overlap as ending at runtime readiness`);
  check(content.includes('onCease') && content.includes('charged'),
    `${page}: must explain onCease and scheduled-end charges`);
}
check(flatPage('configure/schedules-updates.md').includes('two consecutive jobs'),
  'schedules and updates: must explain the continuous single-job limit');

// BKLG-20261122-gr12: raising the V5 job count triggers a cooperative stop request.
const jobCountParagraphs = readFileSync(join(docsRoot, 'configure/schedules-updates.md'), 'utf8')
  .split(/\r?\n[ \t]*\r?\n/).map((paragraph) => paragraph.replace(/\s+/g, ' '));
check(jobCountParagraphs.some((paragraph) => paragraph.includes('Raising `jobs`') && paragraph.includes('asks the old jobs')),
  'schedules and updates: explain the cooperative stop request in the paragraph about raising the job count');

// BKLG-20261122-ynk9: V5 update waits appear in Application Activity.
for (const page of ['configure/schedules-updates.md', 'operate/update.md']) {
  const content = flatPage(page);
  check(content.includes('Policy update waiting') && content.includes('next_renewal'),
    `${page}: must explain next_renewal and the Policy update waiting entry`);
}
check(/^## I published, but no new job started$/m.test(
  readFileSync(join(docsRoot, 'troubleshooting/deployment.md'), 'utf8')),
  'troubleshooting/deployment.md: missing the published update wait heading');

check(/^## Cooperative stop \(onCease\)$/m.test(runtimeSdkReferencePage),
  'runtime SDK: missing cooperative stop section');

const runtimeBuildText = buildRuntimeSdkPage.replace(/\s+/g, ' ');
const runtimeReferenceText = runtimeSdkReferencePage.replace(/\s+/g, ' ');
for (const [page, content] of [
  ['build/runtime-sdk', buildRuntimeSdkPage],
  ['reference/runtime-sdk', runtimeSdkReferencePage],
]) {
  check(content.includes(runtimeContextSdkPin), `${page}: omits released context SDK pin`);
  check(content.includes('Release-gated v1') && /public availability waits for the diagnostic readback/i.test(content.replace(/\s+/g, ' ')),
    `${page}: runtime context omits its diagnostic release gate`);
}
check(capabilitiesPage.includes('| Job runtime context — `runtime.context` from bootstrap and `POST /api/jobs/runtime-context` | Release-gated v1; SDK `v0.3.38`; public availability waits for the diagnostic readback (BKLG-20260714-9xxm) |'),
  'runtime context: canonical capability row must keep its diagnostic release gate');
check(capabilitiesPage.includes('| Node.js background bundle and runtime SDK `0.3.38` | v1 |'),
  'runtime SDK: baseline capability version differs from supported pin');
for (const [token, meaning] of [
  ['## Read what Liskov knows about this job', 'task section'],
  ['`application.uid` is the stable key', 'stable identity'],
  ['labels that may change', 'mutable labels'],
  ['Do not key durable logic on a label.', 'label non-key rule'],
  ['VPNs, carrier NAT, mobile gateways and IPv6 privacy addresses', 'IP caveats'],
  ['introspection, not a portable attestation', 'trust boundary'],
  ['it is not GPS, residency evidence or a compliance proof', 'no location proof'],
  ['Call it when you need it; the SDK never polls for runtime context', 'explicit refresh only'],
  ['never logs the context automatically', 'no automatic context logging'],
  ['A replayed or too-frequent refresh is refused.', 'refresh refusal'],
  ['does not redeploy, reserve or charge Service Credits.', 'refresh spend boundary'],
  ['snapshot only on success', 'cache replacement boundary'],
  ['does not guarantee a `ready` geography state', 'refresh cannot force current geo'],
  ['It can be `undefined`', 'optional block'],
]) {
  check(runtimeBuildText.includes(token), `runtime context guide omits ${meaning}`);
}
check(buildRuntimeSdkPage.indexOf('## Read what Liskov knows about this job')
    > buildRuntimeSdkPage.indexOf('## Read configuration after bootstrap')
    && buildRuntimeSdkPage.indexOf('## Read what Liskov knows about this job')
    < buildRuntimeSdkPage.indexOf('## Choose capability modes deliberately'),
  'runtime context task must follow configuration reads');
for (const status of ['ready', 'pending', 'stale', 'disabled', 'unavailable', 'not_observed']) {
  check(buildRuntimeSdkPage.includes(`| \`${status}\` |`), `runtime context guide omits geography state ${status}`);
}
check(buildRuntimeSdkPage.includes('| `pending` | Geography is not yet resolved for the observed IP; `countryCode`, `countryName`, `region`, `city` and `asOfMs` are `null` until it is resolved. |'),
  'runtime context guide must keep pending geography and asOfMs null');
check(runtimeBuildText.includes('not current')
    && runtimeBuildText.includes('provider is switched off'),
  'runtime context guide omits cached/noncurrent/disabled geography semantics');
check(runtimeReferenceText.includes('preserves legitimate empty strings and zero timestamps')
    && runtimeReferenceText.includes('milliseconds since the Unix epoch')
    && runtimeReferenceText.includes('`refreshNow()` refreshes configuration, secrets and logging, not runtime context.'),
  'runtime context reference omits null/zero/units or refresh separation');
check(runtimeSdkReferencePage.includes('| `context` |') && runtimeSdkReferencePage.includes('| `refreshRuntimeContext()` |'),
  'runtime SDK handle omits context accessor or explicit refresh');

// Verbatim owner schema, copied in SDK v0.3.38 from liskov-rs d313102.
const runtimeContextSchemaBytes = readFileSync(join(root, 'examples/liskov-v1/runtime-context.schema.json'));
check(createHash('sha256').update(runtimeContextSchemaBytes).digest('hex')
    === '006df5281972874dab8a6ebe34517d235af3c2e66baaecc4b7ba79b4a309f97a',
  'runtime context fixture differs from released owner schema');
const runtimeContextSchema = JSON.parse(runtimeContextSchemaBytes.toString('utf8'));
function checkRuntimeContextFields(schema, prefix = '') {
  if (schema.$ref) schema = runtimeContextSchema.$defs[schema.$ref.split('/').at(-1)];
  if (schema.properties) {
    for (const [name, field] of Object.entries(schema.properties)) {
      checkRuntimeContextFields(field, prefix ? `${prefix}.${name}` : name);
    }
    return;
  }
  const types = schema.enum
    ? schema.enum.map(value => `"${value}"`)
    : (Array.isArray(schema.type) ? schema.type : [schema.type]).map(type => type === 'integer' ? 'number' : type);
  if (prefix === 'schema') types[0] = '"proof.liskov.runtime-context.v1"';
  check(runtimeSdkReferencePage.includes(`| \`${prefix}\` | \`${types.join(' \\| ')}\` |`),
    `runtime context reference: field/type differs from released schema: ${prefix}`);
}
checkRuntimeContextFields(runtimeContextSchema);
for (const [code, status] of [
  ['runtime_context_request_invalid', '400'],
  ['runtime_context_job_unbound', '409'],
  ['runtime_context_expiry_invalid', '400'],
  ['runtime_context_request_stale', '403'],
  ['runtime_context_signature_invalid', '403'],
  ['runtime_context_nonce_replayed', '409'],
  ['runtime_context_rate_limited', '429'],
  ['runtime_context_store_unavailable', '503'],
]) {
  check(runtimeSdkReferencePage.includes(`| \`${code}\` | \`${status}\` |`),
    `runtime context reference omits refusal ${status} ${code}`);
}
for (const token of ['LiskovRuntimeContextRefusedError', 'runtime_context_request_refused',
  'SlipwayRuntimeNotReadyError', 'only HTTP 429 and 503 retryable',
  'a failure leaves the previous snapshot intact', 'never retry that signed request']) {
  check(runtimeReferenceText.includes(token), `runtime context reference omits error contract ${token}`);
}
const docsPackage = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
check(docsPackage.devDependencies?.['@proof-computer/liskov-runtime'] === runtimeContextSdkPin,
  'docs example typechecking must use the released context SDK');
for (const fixture of ['', 'examples/liskov-v1/retained-v5-starter', 'examples/liskov-v1/builder-iteration']) {
  const lock = readFileSync(join(root, fixture, 'pnpm-lock.yaml'), 'utf8');
  check(lock.includes(`specifier: ${runtimeContextSdkPin}`) && lock.includes(runtimeContextSdkCommit),
    `${fixture || 'docs root'}: context SDK lock differs from released pin/commit`);
  if (fixture) {
    const pkg = JSON.parse(readFileSync(join(root, fixture, 'package.json'), 'utf8'));
    check(pkg.dependencies?.['@proof-computer/liskov-runtime'] === runtimeContextSdkPin,
      `${fixture}: SDK dependency differs from released context pin`);
  }
}
const runtimeContextExample = readFileSync(join(root, 'examples/liskov-v1/runtime-context.mts'), 'utf8');
const exampleTsconfig = JSON.parse(readFileSync(join(root, 'examples/liskov-v1/tsconfig.json'), 'utf8'));
check(exampleTsconfig.include.includes('runtime-context.mts'), 'runtime context example is not covered by typecheck');
for (const token of ['runtime.context', 'await runtime.refreshRuntimeContext()', 'LiskovRuntimeContext',
  'LiskovRuntimeContextRefusedError', 'snapshot?.application.uid', "geo?.status === 'ready'"]) {
  check(runtimeContextExample.includes(token), `runtime context example omits ${token}`);
}

// Secrets on either processor key kind. JavaScript from runtime SDK 0.3.34.
// Native images from runtime-contact 0.11.1 (BKLG-20261003-yvjo): an older
// native artifact stops before its command starts, and the page makes no
// recovery claim for native images. The admin-only processor readback stays
// off public pages.
const secretsPage = readFileSync(join(docsRoot, 'configure/secrets.md'), 'utf8').replace(/\s+/g, ' ');
check(/\*\*JavaScript applications:\*\* either key kind can serve secrets\./.test(secretsPage),
  'secrets page omits that either key kind serves JavaScript secrets');
check(/Runtime SDK[^.]*\*\*0\.3\.34\*\* is the first release that decrypts a grant on a secp256k1 processor/.test(secretsPage),
  'secrets page omits runtime SDK 0.3.34 as the first release that decrypts a secp256k1 grant');
check(/\*\*0\.3\.33 or older\*\*[^.]*faults once, and Liskov recovers it/.test(secretsPage),
  'secrets page omits that an older JavaScript runtime faults once and is recovered');
check(/\*\*Native images:\*\* like JavaScript applications, either key kind can serve secrets\./.test(secretsPage),
  'secrets page omits that either key kind serves native-image secrets');
check(/Runtime-contact[^.]*\*\*0\.11\.1\*\* is the first release that decrypts a grant on a secp256k1 processor/.test(secretsPage),
  'secrets page omits runtime-contact 0.11.1 as the first release that decrypts a secp256k1 grant');
check(/artifact built with an older runtime-contact[^.]*stops before its command starts/.test(secretsPage),
  'secrets page omits that an older native runtime-contact stops before its command starts');
check(/Rebuild and publish a successor artifact to pick up the new helper/.test(secretsPage),
  'secrets page omits that rebuilding a native artifact picks up the new helper');
check(!/decrypts secrets on processors with a p256 key only/.test(secretsPage),
  'secrets page still says native images decrypt on p256 processors only');
check(!/Support for secp256k1 keys in native images is coming/.test(secretsPage),
  'secrets page still says secp256k1 support for native images is coming');
check(!/(?:^|[.])[^.]*\bnative\b[^.]*\b(?:faults once|recover(?:s|ed|y)?)\b/i.test(secretsPage)
  && !/(?:^|[.])[^.]*\b(?:faults once|recover(?:s|ed|y)?)\b[^.]*\bnative\b/i.test(secretsPage),
  'secrets page claims recovery for native images');
check(/`v0\.3\.34` is the first release that decrypts a secret grant on a processor with a secp256k1 encryption key/
  .test(readFileSync(join(docsRoot, 'reference/runtime-sdk.md'), 'utf8').replace(/\s+/g, ' ')),
  'runtime SDK reference omits v0.3.34 as the first secp256k1-decrypting release');
check(!/lockboxCapable/.test(combined), 'public docs name the admin-only lockboxCapable processor field');
check(combined.includes('QmQCpRJ593xRyKko9smvtFixzfAGwDuG6gXBemRtUeSe4U'), 'Uptime Prober CID differs from descriptor');
check(combined.includes('7545ffe44288c548ff4dea09ef0c0dc318a8dd490c5dc822becec3ff0d307d57'), 'Uptime Prober digest differs from descriptor');
check(combined.includes('UPTIME_PROBER_TG_BOT_TOKEN'), 'Uptime Prober secret destination differs from descriptor');

// Bounded first-contact recovery keeps its release gate and exact-pin boundary.
const firstContactRecoveryPage = readFileSync(join(docsRoot, 'concepts/replacement-custody.md'), 'utf8');
const neverContactedConcept = firstContactRecoveryPage
  .split('### Never-contacted retained V5 jobs (release-gated)\n')[1]
  ?.split('\n### Bootstrap stall in retained V5 jobs (release-gated)\n')[0] ?? '';
check(neverContactedConcept.includes('no implicit fallback'), 'first-contact recovery omits exact-pin refusal');
check(neverContactedConcept.includes('verify output from the successor workload'), 'first-contact recovery confuses submission with workload success');

// BKLG-20261117-uixl: bootstrap-stall recovery stays release-gated. The
// concepts section quotes the merged Activity and Coverage sentences.
// Promotion waits for a later packet after the live readback.
const bootstrapStallConcept = firstContactRecoveryPage
  .split('### Bootstrap stall in retained V5 jobs (release-gated)\n')[1]
  ?.split('\nThe core distinction is simple:')[0] ?? '';
const bootstrapStallNormalized = bootstrapStallConcept.replace(/\*\*/g, '').replace(/\s+/g, ' ');
check(bootstrapStallConcept.includes('release-gated'),
  'bootstrap stall section loses release-gated');
check(bootstrapStallConcept.includes('no implicit fallback'),
  'bootstrap stall section loses no implicit fallback');
check(bootstrapStallNormalized.includes('three attempts in a row'),
  'bootstrap stall section loses the limit of three');
check(bootstrapStallNormalized.includes('creates no customer Hold'),
  'bootstrap stall section does not say that no Hold is created');
// BKLG-20261217-ocul: ADR-0334. One copy of each phrase, checked on its own
// in the concept section and in the troubleshooting paragraph.
const streakLimitSentence = 'Runtime has stopped responding during startup on three attempts in a row — automatic replacement is paused until a runtime starts successfully or the Application is published again.';
const publishRearm = 'Publishing the Application again, or a runtime that starts successfully, clears that pause.';
check(bootstrapStallNormalized.includes(streakLimitSentence),
  'bootstrap stall section loses the streak-limit sentence');
check(bootstrapStallNormalized.includes(publishRearm),
  'bootstrap stall section loses publish re-arm');
check(!bootstrapStallNormalized.includes('no further replacement for this window'),
  'bootstrap stall section still says there is no further replacement for this window');
check(!bootstrapStallNormalized.includes('does not clear that pause'),
  'bootstrap stall section still says publishing does not clear that pause');
const deploymentNormalized = deploymentTroubleshootingPage.replace(/\s+/g, ' ');
const stallMarker = 'A runtime that stopped responding during startup is a separate release-gated case.';
const stallStart = deploymentNormalized.indexOf(stallMarker);
const stallEnd = deploymentNormalized.indexOf(' ## ', stallStart + stallMarker.length);
const bootstrapStallTroubleshooting = stallStart >= 0
  ? deploymentNormalized.slice(stallStart, stallEnd > stallStart ? stallEnd : undefined)
  : '';
check(bootstrapStallTroubleshooting.includes(streakLimitSentence),
  'deployment troubleshooting loses the streak-limit sentence');
check(bootstrapStallTroubleshooting.includes(publishRearm),
  'deployment troubleshooting loses publish re-arm');
check(!bootstrapStallTroubleshooting.includes('no further replacement for this window'),
  'deployment troubleshooting still says there is no further replacement for this window');
check(!bootstrapStallTroubleshooting.includes('does not clear that pause'),
  'deployment troubleshooting still says publishing does not clear that pause');
const bootstrapStallCapability = capabilitiesPage.split('\n').find((line) =>
  line.startsWith('| Early replacement of a retained V5 job whose runtime stops responding during startup |')) ?? '';
check(bootstrapStallCapability.includes('Release-gated v1')
  && bootstrapStallCapability.includes('not a supported customer capability yet'),
  'bootstrap stall capability row promotes availability or drops the release gate');

// BKLG-20261219-zfad: ADR-0335. An early finished-run report stays
// release-gated. The two Activity sentences are the shipped liskov-activity
// vectors. The capability row for replace-after-failure stays on
// capabilities.md and is not restated here.
const earlyFinishHeading = '### When a job finishes before its window ends (release-gated)\n';
const earlyFinishConcept = firstContactRecoveryPage.split(earlyFinishHeading)[1]
  ?.split('\nThe core distinction is simple:')[0] ?? '';
const earlyFinishNormalized = earlyFinishConcept.replace(/\*\*/g, '').replace(/\s+/g, ' ');
const finishedRunSentence = 'The job finished before its window ended. A replacement is starting.';
const replacementPausedSentence = 'The job has stopped on three attempts in a row. Automatic replacement is paused until a job stays up for an hour or the Application is published again.';
check(earlyFinishConcept.includes('release-gated'),
  'early-finish section loses release-gated');
check(earlyFinishNormalized.includes(finishedRunSentence),
  'early-finish section loses the finished-run replacement sentence');
check(earlyFinishNormalized.includes(replacementPausedSentence),
  'early-finish section loses the three-attempt pause sentence');
check(earlyFinishNormalized.includes('signed a healthy check-in and no fatal')
  && earlyFinishNormalized.includes('shows the rest of the window as unused')
  && earlyFinishNormalized.includes('omits lost-contact events')
  && earlyFinishNormalized.includes('signed fatal')
  && earlyFinishNormalized.includes('Liskov buys no replacement on either schedule'),
  'early-finish section loses the interval and once statement');
check(earlyFinishNormalized.includes('two minutes without check-ins')
  && earlyFinishNormalized.includes('Liskov replaces the job')
  && earlyFinishNormalized.includes('takes its own reserve for the rest of the window')
  && earlyFinishNormalized.includes('After Ready, the count restarts after an hour of contact')
  && earlyFinishNormalized.includes('within two minutes of the registered window end')
  && earlyFinishNormalized.includes('Reaching Ready does not restart the count by itself')
  && earlyFinishNormalized.includes('During startup, the count restarts on a successful start or a publish'),
  'early-finish section loses the continuous statement');
check(bootstrapStallNormalized.includes('two minutes when Acurast has reported that the job finished'),
  'bootstrap stall section omits the two-minute finished-job case');
check(!/stays silent for five minutes\./.test(bootstrapStallConcept),
  'bootstrap stall section still says a startup stall always needs five minutes');
check(firstContactRecoveryPage.replace(/\s+/g, ' ').includes('does not wait for its scheduled end'),
  'replacement custody still says a continuous job that exits waits for its scheduled end');
check(deploymentTroubleshootingPage.replace(/\s+/g, ' ').includes('does not wait for that scheduled end'),
  'deployment troubleshooting still says a continuous job that exits waits for its scheduled end');
const schedulesUpdatesPage = readFileSync(join(docsRoot, 'configure/schedules-updates.md'), 'utf8');
check(schedulesUpdatesPage.includes('finishes before its window ends is finished, and Liskov buys no replacement')
  && schedulesUpdatesPage.includes('#when-a-job-finishes-before-its-window-ends-release-gated'),
  'fixed-interval section loses the early-finish link');
check(deploymentTroubleshootingPage.includes('## A job keeps being replaced')
  && deploymentTroubleshootingPage.includes('exits by design')
  && deploymentTroubleshootingPage.includes('startup fails')
  && deploymentTroubleshootingPage.includes(replacementPausedSentence),
  'deployment troubleshooting loses the repeated-replacement entry');
check(/From SDK version 0\.3\.40, the first health check-in is sent as soon as startup succeeds/.test(runtimeSdkReferencePage)
  && runtimeSdkReferencePage.includes('A positive `initialDelayMs` delays it.')
  && runtimeSdkReferencePage.includes('This timing stays release-gated.'),
  'runtime SDK reference omits the release-gated immediate first health check-in');

// BKLG-20261020-fhse: ADR-0241/0242 prepare a contract, not a live capability.
// The researched owner SHA is evidence of the source boundary only. Promotion
// belongs to a separate release review with production evidence for each mode.
const chainRecovery = JSON.parse(readFileSync(join(root, 'fixtures', 'liskov-chain-failure-recovery-contract.json'), 'utf8'));
check(chainRecovery.schema === 'proof.liskov.docs-chain-failure-recovery-contract.v1'
  && JSON.stringify(chainRecovery.acceptedAdrs) === JSON.stringify(['ADR-0241', 'ADR-0242'])
  && chainRecovery.researchedAt === '2026-10-20'
  && chainRecovery.researchedOwner?.repo === 'liskov-rs'
  && chainRecovery.researchedOwner?.commit === '3ee88d84f51b66335dd1b78dbd829be9b796f3bd',
  'chain recovery fixture lost its accepted decisions or researched owner SHA');
check(JSON.stringify(chainRecovery.researchedOwner?.sourcePaths) === JSON.stringify([
  'crates/slipway-execution-store/src/chain_execution/report_finality.rs',
  'crates/liskov-worker-composition/src/executor_run/v5_launch/failure_hold.rs',
  'crates/liskov-worker-composition/src/executor_run/v5_launch/occurrence_lifecycle.rs',
  'crates/liskov-worker-composition/src/chain_recovery.rs',
]), 'chain recovery fixture lost its evidence, recovery, mode or rollout source boundary');
check(chainRecovery.availability === 'release-gated' && chainRecovery.rolloutEvidence === null
  && chainRecovery.supportBoundary?.customerAvailable === false,
  'chain recovery availability promotion requires separately verified production evidence; this preparation must stay release-gated with rolloutEvidence null');
check(chainRecovery.supportBoundary?.continuous === 'first-delivery-scope-awaits-release-verification'
  && chainRecovery.supportBoundary?.once === 'accepted-design-awaits-implementation-and-release'
  && chainRecovery.supportBoundary?.interval === 'accepted-design-awaits-implementation-and-release'
  && chainRecovery.supportBoundary?.publicRuntimeFailureMode === 'wait_until_scheduled_end',
  'chain recovery fixture promotes a mode or changes the public runtime-failure default');
check(chainRecovery.rollout?.default === 'observe'
  && chainRecovery.rollout?.observeBuysAdditionalExecution === false
  && chainRecovery.rollout?.unmatchedCanaryBuysAdditionalExecution === false
  && chainRecovery.rollout?.globalActivationPromised === false
  && JSON.stringify(chainRecovery.rollout?.canaryBinding) === JSON.stringify([
    'applicationUid', 'policyDigest', 'stableMember', 'occurrence', 'failedDeployOperation',
  ]), 'chain recovery fixture loses observation non-spend or exact canary binding');
check(chainRecovery.evidence?.finalizedChainFailure === 'placement-evidence'
  && chainRecovery.evidence?.chainFailureAloneProvesApplicationFault === false
  && chainRecovery.evidence?.chainFailureAloneCreatesCustomerHold === false
  && chainRecovery.evidence?.servingSilenceTriggersReplacement === false,
  'chain recovery fixture conflates placement evidence, application fault, Holds or silence');
check(chainRecovery.nonrenewingDesign?.window === 'original-remaining-run-window'
  && chainRecovery.nonrenewingDesign?.replacement === 'fresh-attempt-same-logical-run'
  && chainRecovery.nonrenewingDesign?.newFullDurationWindow === false
  && chainRecovery.nonrenewingDesign?.additionalManualRunAuthorization === false
  && chainRecovery.nonrenewingDesign?.expiredOrIllegallyShortRemainder === 'no-replacement'
  && chainRecovery.nonrenewingDesign?.intervalGridChanges === false
  && chainRecovery.nonrenewingDesign?.intervalOverlapAllowed === false,
  'chain recovery fixture loses the accepted fixed-window once/interval boundary');
const chainCapability = capabilitiesPage.split('\n').find(line => line.startsWith('| Native finalized chain-failure recovery |')) ?? '';
check(capabilitiesPage.includes('| Runtime replace-after-failure | Internal; v1 waits for scheduled end |')
  && chainCapability.startsWith('| Native finalized chain-failure recovery | Internal; release-gated.')
  && chainCapability.includes('Continuous recovery is the first delivery scope, not a released customer capability')
  && chainCapability.includes('once/interval design uses only the original remaining run window')
  && chainCapability.includes('separately awaits implementation and release')
  && chainCapability.includes('authorizes no additional spend')
  && chainCapability.includes('no global activation is promised'),
  'chain recovery capabilities wording promotes availability or loses mode/spend boundaries');
const chainConcept = firstContactRecoveryPage.split('### Finalized chain failure (internal, release-gated)\n')[1]?.split('\n### Never-contacted')[0] ?? '';
const chainTroubleshooting = deploymentTroubleshootingPage
  .split('### Finalized chain failure and recovery availability\n')[1]?.split('\n## ')[0] ?? '';
const chainActionPlan = statusActionPlanPage.split('### Chain failure is not a customer Hold\n')[1]?.split('\n### ')[0] ?? '';
check(chainConcept.replace(/\s+/g, ' ').includes('not a released customer capability')
  && chainTroubleshooting.trimStart().startsWith('Native chain-failure recovery remains internal and release-gated.')
  && chainActionPlan.includes('Native chain-failure recovery remains internal and release-gated.'),
  'chain recovery narrative conflicts with the internal/release-gated capability classification');
for (const [surface, content] of [
  ['concept', chainConcept], ['troubleshooting', chainTroubleshooting], ['Action Plan', chainActionPlan],
]) {
  const normalized = content.replace(/\*\*/g, '').replace(/\s+/g, ' ');
  for (const token of ['release-gated', 'Continuous recovery is the first delivery scope',
    'placement evidence', 'does not prove an application fault and creates no customer Hold',
    'signed runtime failure', 'never', 'bootstrap stall', 'silence',
    'default observe behavior records evidence but buys nothing', 'canary',
    'Application', 'policy', 'stable job member', 'occurrence', 'failed deploy operation',
    'No global activation is promised', 'intent', 'pacing', 'spend', 'debug',
    'original remaining run window']) {
    check(normalized.toLowerCase().includes(token.toLowerCase()), `chain recovery ${surface} wording loses the gated evidence contract: ${token}`);
  }
}
const normalizedChainConcept = chainConcept.replace(/\*\*/g, '').replace(/\s+/g, ' ');
for (const token of ['once/interval recovery separately awaits implementation and release',
  'same logical run and its original end', 'fresh attempt', 'never buys a new full-duration window',
  'An expired or illegally short remainder admits no replacement', 'non-overlap rule',
  'no implicit fallback', 'serving silence alone does not trigger replacement',
  'Neither observation nor an unmatched canary blocks ordinary renewal or existing signed-failure and first-contact recovery']) {
  check(normalizedChainConcept.toLowerCase().includes(token.toLowerCase()), `chain recovery concept loses its mode/safety boundary: ${token}`);
}
const normalizedChainTroubleshooting = chainTroubleshooting.replace(/\*\*/g, '').replace(/\s+/g, ' ');
for (const token of ['once/interval recovery separately awaits implementation and release',
  'Inspect', 'Action Plan', 'When recovery is available', 'verify output from the successor workload',
  'reserve more Service Credits', 'wait', 'contact support', 'no implicit fallback',
  'An unavailable evidence read is not proof of either success or absence']) {
  check(normalizedChainTroubleshooting.includes(token), `chain recovery troubleshooting loses its safe customer path: ${token}`);
}

// BKLG-20260904-25fj: released V6 identities. The fixture holds the values.
// Sentences that must appear live only in releaseOnlyFacts[].text.
const v6CandidateContract = JSON.parse(readFileSync(v6CandidateContractPath, 'utf8'));
const v6ManifestPage = readFileSync(join(docsRoot, 'reference', 'manifest-v6.md'), 'utf8');
const v6IngressPage = readFileSync(join(docsRoot, 'operate', 'private-ingress-v6.md'), 'utf8');
const v6IngressTroublePage = readFileSync(join(docsRoot, 'troubleshooting', 'private-ingress-v6.md'), 'utf8');
const v6CustodyPage = readFileSync(join(docsRoot, 'operate', 'self-custody-v6.md'), 'utf8');
const v6PreparedPages = {
  'reference/manifest-v6': v6ManifestPage,
  'operate/private-ingress-v6': v6IngressPage,
  'troubleshooting/private-ingress-v6': v6IngressTroublePage,
  'reference/service-discovery-v6': v6DiscoveryPage,
  'operate/self-custody-v6': v6CustodyPage,
};
const v6PublishedPages = {
  'reference/manifest-v6': v6ManifestPage,
  'operate/private-ingress-v6': v6IngressPage,
  'troubleshooting/private-ingress-v6': v6IngressTroublePage,
};
check(v6CandidateContract.schema === 'proof.liskov.docs-v6-candidate-contract.v1', 'V6 release: wrong schema');
check(v6CandidateContract.documentationMode === 'released', 'V6 release: documentationMode must be released');
check(v6CandidateContract.availability === 'released', 'V6 release: availability must be released');
check(v6CandidateContract.releaseToggle === null, 'V6 release: releaseToggle must stay null');
check(/^\d{4}-\d{2}-\d{2}$/u.test(v6CandidateContract.verifiedAt ?? ''), 'V6 release: verifiedAt missing');
const v6IdentityNames = ['cli', 'console', 'runtimeHelper', 'tailscaleProvider'];
check(
  JSON.stringify(Object.keys(v6CandidateContract.identities ?? {}).sort()) === JSON.stringify([...v6IdentityNames].sort()),
  'V6 release: identity set drifted',
);
const v6ReleasedRefs = {
  cli: 'v0.20.0',
  console: null,
  runtimeHelper: 'v0.12.2',
  tailscaleProvider: 'v1.98.10-liskov.1',
};
for (const name of v6IdentityNames) {
  const identity = v6CandidateContract.identities?.[name];
  check(identity !== undefined, `V6 release: ${name} identity missing`);
  if (identity === undefined) continue;
  for (const key of ['repository', 'sourceCommit', 'ownerPath', 'sourceVersion']) {
    check(typeof identity[key] === 'string' && identity[key].length > 0, `V6 release: ${name}.${key} missing`);
  }
  check(identity.releasedRefContainingCommit === v6ReleasedRefs[name], `V6 release: ${name} released ref drifted`);
  check(/^[0-9a-f]{40}$/u.test(identity.sourceCommit ?? ''), `V6 release: ${name}.sourceCommit is not a full git commit`);
  check(v6ManifestPage.includes(identity.sourceCommit), `V6 release: manifest-v6 omits the ${name} source commit`);
}
check(
  v6CandidateContract.identities?.runtimeHelper?.nearestTagCommit === v6CandidateContract.identities?.runtimeHelper?.sourceCommit
    && v6CandidateContract.identities?.runtimeHelper?.nearestTagContainsSource === true,
  'V6 release: the released helper tag must contain the peeled commit',
);
const providerArtifact = v6CandidateContract.identities?.tailscaleProvider?.artifact;
check(providerArtifact?.repository === 'proof-computer/tailscale', 'V6 release: provider repository missing');
check(typeof providerArtifact?.tag === 'string' && providerArtifact.tag.startsWith('v'), 'V6 release: provider tag missing');
check(typeof providerArtifact?.descriptorId === 'string' && providerArtifact.descriptorId.length > 0, 'V6 release: provider descriptor missing');
check(/^[0-9a-f]{64}$/u.test(providerArtifact?.archiveSha256 ?? ''), 'V6 release: provider archive digest must be the full SHA-256');
check(v6IngressPage.includes(providerArtifact?.descriptorId ?? 'missing-descriptor'), 'V6 release: private-ingress omits the provider descriptor');
check(v6IngressPage.includes(providerArtifact?.archiveSha256 ?? 'missing-archive'), 'V6 release: private-ingress omits the provider archive digest');
const v6DiscoveryHelper = v6CandidateContract.discoveryHelper;
check(
  v6DiscoveryHelper?.releasedRefContainingCommit === null
    && v6DiscoveryHelper?.nearestTagContainsSource === false
    && v6DiscoveryHelper?.nearestTagCommit === 'fdf50ed0621f316f687c6b34222dca2de92808d9'
    && /^[0-9a-f]{40}$/u.test(v6DiscoveryHelper?.sourceCommit ?? ''),
  'V6 release: discovery helper identity drifted',
);
check(
  v6DiscoveryPage.includes(v6DiscoveryHelper?.sourceCommit ?? 'missing-helper'),
  'V6 release: service-discovery omits the discovery helper source commit',
);
check(
  !v6ManifestPage.includes(v6DiscoveryHelper?.sourceCommit ?? 'missing-helper'),
  'V6 release: reference/manifest-v6 names the unreleased discovery helper 634ffcfa',
);
check(
  v6ManifestPage.includes(v6CandidateContract.identities?.runtimeHelper?.sourceCommit ?? 'missing-released-helper')
    && v6ManifestPage.includes('`0.12.2`'),
  'V6 release: manifest-v6 omits the released helper v0.12.2',
);
const v6SelfCustody = v6CandidateContract.selfCustody ?? {};
check(v6SelfCustody.page === 'operate/self-custody-v6', 'V6 release: self-custody page drifted');
check(v6SelfCustody.factId === 'signer-customer-artifact', 'V6 release: signer fact drifted');
check(v6SelfCustody.identity?.releasedRefContainingCommit === null, 'V6 release: signer release identity must stay null');
check(
  /^[0-9a-f]{40}$/u.test(v6SelfCustody.identity?.sourceCommit ?? '')
    && v6CustodyPage.includes(v6SelfCustody.identity.sourceCommit)
    && !v6IngressPage.includes(v6SelfCustody.identity.sourceCommit)
    && !v6ManifestPage.includes(v6SelfCustody.identity.sourceCommit),
  'V6 release: signer source commit must stay on the draft page',
);
check(
  v6SelfCustody.ownersReadAt === v6SelfCustody.identity?.sourceCommit,
  'V6 release: signer ownersReadAt drifted',
);
// BKLG-20261126-lr1d: xyny and jese vendored the same liskov-rs bundle.
const v6OwnerBundle = {
  bundleOwnerCommit: 'bbb0dbe79178a0bf74f048c664c52b5e91697697',
  sourceDigest: 'sha256:4f5cba9d543ac34938f52d388f0ccbb5b8e1d457536386c6f0459ffd4c65249b',
  manifestDigest: 'sha256:d2e4460aa9af497e0e0f638e470fa623bb8d50efce976fab9f721b4b7b513590',
};
const v6BundleSources = {
  cli: {
    repository: 'proof-computer/proof-cli-liskov',
    sourceCommit: '0ed73306dacbab4af095041ac9b22a4a4afe3a1e',
    ...v6OwnerBundle,
  },
  examples: {
    repository: 'proof-computer/liskov-examples',
    sourceCommit: '74146b88ff0551ddd016065fb93b05d583e2ec1d',
    ...v6OwnerBundle,
  },
};
check(
  JSON.stringify(Object.keys(v6CandidateContract.policyBundles ?? {}).sort()) === JSON.stringify(Object.keys(v6BundleSources).sort()),
  'V6 release: policy bundle set drifted',
);
const v6PublicationPairs = [5, 6].map(schemaVersion => ({
  schema: 'proof.liskov.application-manifest',
  schemaVersion,
  releaseMode: 'source',
}));
const v6ManifestLines = v6ManifestPage.split('\n');
for (const [bundleName, source] of Object.entries(v6BundleSources)) {
  const bundle = v6CandidateContract.policyBundles?.[bundleName];
  check(bundle != null, `V6 release: ${bundleName} policy bundle missing`);
  if (bundle == null) continue;
  for (const [field, expected] of Object.entries(source)) {
    check(bundle[field] === expected, `V6 release: ${bundleName} bundle ${field} differs from the pinned source`);
  }
  check(Array.isArray(bundle.supportedManifestSchemaVersions) && bundle.supportedManifestSchemaVersions.includes(6), `V6 release: ${bundleName} must support manifest schema 6`);
  check(
    JSON.stringify(bundle.publicationPairs) === JSON.stringify(v6PublicationPairs),
    `V6 release: ${bundleName} publication pairs must be exactly V5 source and V6 source`,
  );
  const bundleRow = `| ${Object.values(source).map(value => `\`${value}\``).join(' | ')} |`;
  const documentedRows = v6ManifestLines.filter(line => line.startsWith(`| \`${source.repository}\` |`));
  check(documentedRows.length === 1 && documentedRows[0] === bundleRow,
    `V6 release: manifest-v6 must have one ${bundleName} bundle row matching the pinned source`);
}
const [, v6HealthSection = ''] = v6ManifestPage.split(/^### `health`$/mu);
const v6Health = v6HealthSection.split(/^## /mu, 1)[0];
check(v6ManifestLines.some(line => line.startsWith('| `health` | yes, on `native_image` |')),
  'V6 release: manifest-v6 must require service health on native_image');
for (const pointer of ['/ingress/<service>/health', '/ingress/<service>/health/<slot>']) {
  check(v6Health.includes(`\`${pointer}\``), `V6 release: manifest-v6 health section must document ${pointer}`);
}
check(!v6Health.includes('| `{exec:'), 'V6 release: manifest-v6 must omit exec from the supported probe table');
check(
  JSON.stringify([...(v6CandidateContract.pages?.published ?? [])].sort()) === JSON.stringify([...v6PublishedIds].sort()),
  'V6 release: published page list drifted',
);
check(
  JSON.stringify(v6CandidateContract.pages?.draft) === JSON.stringify(['reference/service-discovery-v6']),
  'V6 release: draft page list drifted',
);
check(!Object.hasOwn(v6CandidateContract.pages ?? {}, 'unlisted'), 'V6 release: published contract must not keep an unlisted page list');
for (const id of v6CandidateContract.pages?.published ?? []) {
  check(expectedIds.includes(id) && !unlistedIds.has(id), `V6 release: ${id} is not a published page`);
}
for (const id of v6CandidateContract.pages?.draft ?? []) {
  check(candidateDraftIds.has(id), `V6 release: ${id} left the draft set`);
}
check(candidateDraftIds.has(v6SelfCustody.page), 'V6 release: self-custody page left the draft set');
const v6EditKeys = ['repository', 'path', 'key', 'change'];
for (const [listName, edits] of [
  ['promotionEdits', v6CandidateContract.promotionEdits],
  ['demotionEdits', v6CandidateContract.demotionEdits],
  ['selfCustody.promotionEdits', v6SelfCustody.promotionEdits],
  ['selfCustody.demotionEdits', v6SelfCustody.demotionEdits],
]) {
  check(Array.isArray(edits) && edits.length > 0, `V6 release: ${listName} missing`);
  for (const edit of edits ?? []) {
    for (const key of v6EditKeys) {
      check(typeof edit[key] === 'string' && edit[key].length > 0, `V6 release: ${listName} entry lacks ${key}`);
    }
  }
}
const v6PromotionPaths = new Set((v6CandidateContract.promotionEdits ?? []).map((edit) => edit.path));
for (const path of [
  'scripts/check-liskov-docs.mjs',
  'sidebarsLiskov.ts',
  'docs/liskov/reference/manifest-v6.md',
  'docs/liskov/operate/private-ingress-v6.md',
  'docs/liskov/troubleshooting/private-ingress-v6.md',
  'docs/liskov/reference/capabilities.md',
  'docs/liskov/operate/integrations.md',
  'docs/liskov/operate/runtime-ssh.md',
  'docs/liskov/build/policy-skill.md',
  'docs/liskov/reference/manifest-v7.md',
  'docs/liskov/reference/manifest-v5.md',
  'docs/liskov/build/manifest-v5.md',
  'docs/liskov/reference/glossary.md',
  'docs/liskov/concepts/domain-model.md',
  'docs/liskov/troubleshooting/build-publish.md',
  'docs/liskov/get-started/choose-your-path.md',
]) {
  check(v6PromotionPaths.has(path), `V6 release: promotion checklist omits ${path}`);
}
for (const path of [...v6PromotionPaths]) {
  check(!path.includes('service-discovery-v6'), `V6 release: promotion checklist still names ${path}`);
}
check(!v6PromotionPaths.has('docs/liskov/reference/cli.md'), 'V6 release: signer promotion must stay in the self-custody block');
const v6DemotionPaths = new Set((v6CandidateContract.demotionEdits ?? []).map((edit) => edit.path));
for (const path of v6PromotionPaths) check(v6DemotionPaths.has(path), `V6 release: demotion checklist omits ${path}`);
const v6DemotionKeys = new Set((v6CandidateContract.demotionEdits ?? []).map((edit) => `${edit.path}\0${edit.key}`));
for (const edit of v6CandidateContract.promotionEdits ?? []) {
  check(v6DemotionKeys.has(`${edit.path}\0${edit.key}`), `V6 release: demotion checklist omits ${edit.path} (${edit.key})`);
}
const v6CustodyPromotionPaths = new Set((v6SelfCustody.promotionEdits ?? []).map((edit) => edit.path));
check(v6CustodyPromotionPaths.has('docs/liskov/reference/cli.md'), 'V6 release: self-custody promotion omits the CLI signer row');
const v6CustodyDemotionPaths = new Set((v6SelfCustody.demotionEdits ?? []).map((edit) => edit.path));
for (const path of v6CustodyPromotionPaths) {
  check(v6CustodyDemotionPaths.has(path), `V6 release: self-custody demotion omits ${path}`);
}
const v6FactIds = [
  'corpus-pin',
  'device-key-cleanup',
  'effective-policy-schema-digest',
  'helper-customer-artifact',
  'inbound-reachability-candidate-reasons',
  'inbound-reachability-dial-bound',
  'inbound-reachability-placement-bound',
  'inbound-reachability-stale-bound',
  'integration-reenable',
  'job-restart-report',
  'manifest-schema-digest',
  'processor-criteria-read-surface',
  'production-registration',
  'provider-customer-artifact',
  'rc-digest',
  'signer-customer-artifact',
  'ssh-login-user',
];
const v6ActualFactIds = [
  ...(v6CandidateContract.releaseOnlyFacts ?? []).map((fact) => fact.id),
  v6SelfCustody.factId,
].sort();
check(JSON.stringify(v6ActualFactIds) === JSON.stringify(v6FactIds), 'V6 release: fact ids drifted');
for (const fact of v6CandidateContract.releaseOnlyFacts ?? []) {
  const page = v6PreparedPages[fact.page];
  check(typeof fact.id === 'string' && page !== undefined, `V6 release: fact ${String(fact.id)} has no prepared page`);
  if (candidateDraftIds.has(fact.page)) {
    check(/pinned when V6 is released/iu.test(page ?? ''), `V6 release: draft fact ${fact.id} lost its release deferral`);
  } else {
    check(typeof fact.text === 'string' && fact.text.length > 0 && page?.replace(/\s+/gu, ' ').includes(fact.text), `V6 release: ${fact.page} omits fact ${fact.id}`);
  }
}
for (const [id, page] of Object.entries(v6PublishedPages)) {
  check(!/pinned when V6 is released/iu.test(page), `V6 release: ${id} still says pinned when V6 is released`);
  check(!page.includes(':::danger[Not released]'), id === 'reference/manifest-v6'
    ? 'V6 release: reference/manifest-v6 regained the Not released notice'
    : `V6 release: ${id} regained the Not released notice`);
  check(!page.includes('self-custody-v6'), `V6 release: ${id} links to self-custody-v6`);
}
check(/pinned when V6 is released/iu.test(v6CustodyPage), 'V6 release: self-custody draft lost its release deferral');
const v6CustodyPattern = /\bsigners?\b|\bsigning\b|sign request|self[-_ ]custody|custody_signer|acu_planck|\bACU\b/iu;
for (const [id, page] of Object.entries(v6PublishedPages)) {
  check(!v6CustodyPattern.test(page), `V6 release: ${id} mentions self-custody`);
}
check(!v6CustodyPattern.test(cliPage), 'V6 release: reference/cli.md gained a signer row');
const v6CapabilityRow = capabilitiesPage.split('\n').find((line) => line.startsWith('| Application Manifest V6 |')) ?? '';
check(v6CapabilityRow.length > 0, 'V6 release: capabilities lacks the Application Manifest V6 row');
check(!v6CustodyPattern.test(v6CapabilityRow), 'V6 release: the Application Manifest V6 capability row mentions self-custody');
for (const id of expectedIds) {
  const page = readFileSync(join(docsRoot, `${id}.md`), 'utf8');
  check(!page.includes('self-custody-v6'), `V6 release: published page ${id} links to self-custody-v6`);
}
check(!v6ManifestPage.includes('acu_planck'), 'V6 release: reference/manifest-v6 regained the acu_planck row');
check(
  !v6IngressPage.includes('proof liskov application signer APP_REF'),
  'V6 release: operate/private-ingress-v6 names proof liskov application signer APP_REF',
);
// BKLG-20261123-hyry: observed funding wording stays on the unreleased draft.
{
  const normalized = v6CustodyPage.replace(/[*`]/gu, '').replace(/\s+/gu, ' ').toLowerCase();
  for (const term of [
    'admitted launches', 'open reserves', 'settled amount in acu',
    'closed, amount unknown', 'count and reasons', 'unresolved holds',
    'observed spend', 'closed, cost not known', 'no_customer_funded_execution',
  ]) {
    check(normalized.includes(term), `V6 release: self-custody draft omits observed funding wording: ${term}`);
  }
  for (const obsolete of [
    'not yet a customer path', 'does not print a funding figure', 'does not render a funding figure',
    'this cli does not render it yet', 'v6_custody_execution_not_built',
  ]) {
    check(!normalized.includes(obsolete), `V6 release: self-custody draft contains obsolete wording: ${obsolete}`);
  }
  for (const [id, page] of Object.entries(v6PublishedPages)) {
    const published = page.replace(/[*`]/gu, '').replace(/\s+/gu, ' ').toLowerCase();
    check(!published.includes('settled amount in acu'), `V6 release: ${id} still carries observed funding wording`);
  }
}
const v6CliVisibility = v6CandidateContract.cliCommandVisibility;
check(
  v6CliVisibility?.sourceCommit === v6CandidateContract.identities?.cli?.sourceCommit &&
    v6CliVisibility?.sourceCommit === v6CandidateContract.ownersReadAt?.['proof-cli-liskov'] &&
    v6CandidateContract.ownersReadAt?.['liskov-runtime-cargo'] === v6CandidateContract.identities?.runtimeHelper?.sourceCommit,
  'V6 release: packaged CLI visibility must use the pinned CLI source commit',
);
const v6OwnerHiddenByCommand = v6CliVisibility?.hiddenByCommand ?? {};
const v6Commands = v6CandidateContract.commands ?? [];
check(
  JSON.stringify(v6Commands.map(({id}) => id).sort()) === JSON.stringify(Object.keys(v6OwnerHiddenByCommand).sort()),
  'V6 release: command set differs from the packaged CLI visibility record',
);
for (const command of v6Commands) {
  check(!command.id.includes('signer'), `V6 release: ${command.id} is a signer command on the published contract`);
  check(
    typeof command.hidden === 'boolean' && command.hidden === v6OwnerHiddenByCommand[command.id],
    `V6 release: ${command.id} visibility differs from the pinned CLI`,
  );
}
for (const commandId of ['liskov application placement-refusals', 'liskov application placement-plan']) {
  check(
    v6Commands.some(({id}) => id === commandId) && v6ManifestPage.includes(`proof ${commandId}`),
    `V6 release: manifest-v6 omits ${commandId}`,
  );
}
check(
  v6IngressPage.includes('proof liskov runtime-ssh attachment endpoints APP_REF ATTACHMENT_ID')
    && v6IngressTroublePage.includes('proof liskov runtime-ssh attachment endpoints APP_REF ATTACHMENT_ID'),
  'V6 release: published pages omit the APP_REF endpoint read',
);
// Moved signer sentences keep APPLICATION_ID. The fixture records the v0.20.0 argument name APP_REF.
for (const suffix of ['', ' pair', ' unpair']) {
  const commandId = `liskov application signer${suffix}`;
  const command = (v6SelfCustody.commands ?? []).find(({id}) => id === commandId);
  const invocation = `proof ${commandId} APPLICATION_ID${suffix === ' unpair' ? ' --yes' : ''}`;
  check(
    command !== undefined && command.args?.[0] === 'APP_REF' && v6CustodyPage.includes(invocation),
    `V6 release: self-custody draft omits ${invocation}`,
  );
  check(command?.hidden === v6SelfCustody.visibility?.[commandId], `V6 release: ${commandId} visibility drifted`);
}
const v6PublicationRefusals = v6CandidateContract.publicationRefusals ?? [];
const v6RefusalCodes = new Set(v6PublicationRefusals.map(({code}) => code));
check(v6PublicationRefusals.length === 13 && v6RefusalCodes.size === 13, 'V6 release: expected 13 distinct integration publication refusals');
const [, v6RefusalSection = ''] = v6IngressTroublePage.split(/^## Publication is refused for an integration$/mu);
const v6RefusalRows = [...v6RefusalSection.split(/^## /mu, 1)[0].matchAll(/^\| `(v6_integration_\w+)` \| (\d{3}) \| (.+) \|$/gmu)];
for (const {code, status, ownerPath, ownerCommit} of v6PublicationRefusals) {
  check(
    /^v6_integration_\w+$/u.test(code) && Number.isInteger(status) &&
      typeof ownerPath === 'string' && ownerPath.length > 0 && /^[0-9a-f]{40}$/u.test(ownerCommit),
    `V6 release: publication refusal lacks owner evidence: ${code}`,
  );
  const rows = v6RefusalRows.filter(([, rowCode]) => rowCode === code);
  check(rows.length === 1, `V6 release: troubleshooting table must list ${code} exactly once (found ${rows.length})`);
  if (rows.length === 1) {
    check(Number(rows[0][2]) === status, `V6 release: troubleshooting table must give ${code} HTTP ${status}`);
  }
}
for (const [, code] of v6RefusalRows) {
  check(v6RefusalCodes.has(code), `V6 release: unknown integration refusal in troubleshooting table: ${code}`);
}

// BKLG-20261121-q47r: the offline core checks job 409696's recorded fixture.
{
  const {verifyRecorded, cidV0, sha256Hex, blake2b256Hex} = await import(
    '../examples/liskov-v1/verify-job-key/verify.mjs'
  );
  const fixturePath = join(root, 'examples/liskov-v1/verify-job-key/fixtures/job-409696.json');
  const fixture = JSON.parse(readFileSync(fixturePath, 'utf8'));
  const page = readFileSync(join(docsRoot, 'operate/verify-job-keys.md'), 'utf8');
  const readme = readFileSync(join(root, 'examples/liskov-v1/verify-job-key/README.md'), 'utf8');
  const passed = verifyRecorded(fixture);
  check(passed.ok, `job-key fixture failed: ${JSON.stringify(passed.checks)}`);
  check(passed.registrationBlock === 5447854, 'job-key fixture did not find registration block 5447854');
  check(passed.acknowledgementBlock === 5447858, 'job-key fixture did not find acknowledgement block 5447858');
  const differ = (before, after, label) => check(JSON.stringify(before) !== JSON.stringify(after), `${label} mutation did not change the fixture`);
  const registration = structuredClone(fixture);
  const registrationBefore = registration.reads.search.localJobIdSequence.atBlockBefore;
  const registrationWas = registrationBefore.value;
  registrationBefore.value = registration.publisher.sequence;
  differ(registrationWas, registrationBefore.value, 'registration search');
  const registrationResult = verifyRecorded(registration);
  check(!registrationResult.checks.registrationSearch.ok, 'registration search accepted a sequence that already reached the job number');
  check(registrationResult.registrationBlock !== 5447854, 'registration search still found block 5447854');
  const acknowledgement = structuredClone(fixture);
  const acknowledgementBefore = acknowledgement.reads.search.storedMatchesBefore.decoded;
  const acknowledgementWas = acknowledgementBefore.acknowledged;
  acknowledgementBefore.acknowledged = true;
  differ(acknowledgementWas, acknowledgementBefore.acknowledged, 'acknowledgement search');
  const acknowledgementResult = verifyRecorded(acknowledgement);
  check(!acknowledgementResult.checks.acknowledgementSearch.ok, 'acknowledgement search accepted an earlier acknowledged match');
  check(acknowledgementResult.acknowledgementBlock !== 5447858, 'acknowledgement search still found block 5447858');
  const otherKey = structuredClone(fixture);
  otherKey.publisher.jobPublicKeys.ed25519 = '11'.repeat(32);
  differ(fixture.publisher.jobPublicKeys.ed25519, otherKey.publisher.jobPublicKeys.ed25519, 'published key');
  check(!verifyRecorded(otherKey).checks.step1.ok, 'step 1 accepted a different ed25519 key');
  const secondKey = structuredClone(fixture);
  secondKey.reads.storedMatches.decoded.pubKeys.push({ed25519: `0x${'22'.repeat(32)}`});
  differ(fixture.reads.storedMatches.decoded.pubKeys.length, secondKey.reads.storedMatches.decoded.pubKeys.length, 'second ed25519 key');
  check(!verifyRecorded(secondKey).checks.step1.ok, 'step 1 accepted more than one ed25519 key');
  const otherSigner = structuredClone(fixture);
  otherSigner.reads.acknowledgementExtrinsic.signer = fixture.publisher.origin;
  differ(fixture.reads.acknowledgementExtrinsic.signer, otherSigner.reads.acknowledgementExtrinsic.signer, 'acknowledgement signer');
  check(!verifyRecorded(otherSigner).checks.step1.ok, 'step 1 accepted a different acknowledgement signer');
  const otherRoot = structuredClone(fixture);
  otherRoot.reads.googleRoot.root0Pem = fixture.reads.attestation.certificateChainRootFirstDerBase64[3];
  differ(fixture.reads.googleRoot.root0Pem, otherRoot.reads.googleRoot.root0Pem, 'Google root');
  check(!verifyRecorded(otherRoot).checks.step3Chain.ok, 'step 3 accepted a chain that does not verify against the Google root');
  const later = structuredClone(fixture);
  later.publisher.acknowledgement.blockTimestamp = '2040-01-01T00:00:00.000Z';
  differ(fixture.publisher.acknowledgement.blockTimestamp, later.publisher.acknowledgement.blockTimestamp, 'verification time');
  check(!verifyRecorded(later).checks.step3Validity.ok, 'step 3 accepted a time past the leaf certificate');
  const revoked = structuredClone(fixture);
  revoked.reads.googleRevocation.chainSerialsListed = ['d50ff25ba3f2d6b3'];
  differ(fixture.reads.googleRevocation.chainSerialsListed, revoked.reads.googleRevocation.chainSerialsListed, 'revocation');
  check(!verifyRecorded(revoked).checks.step3Revocation.ok, 'step 3 accepted a revoked chain serial');
  const otherAccount = structuredClone(fixture);
  otherAccount.publisher.processorAccountHex = `8${fixture.publisher.processorAccountHex.slice(1)}`;
  differ(fixture.publisher.processorAccountHex, otherAccount.publisher.processorAccountHex, 'processor account');
  check(!verifyRecorded(otherAccount).checks.step3Account.ok, 'step 3 accepted a changed processor account');
  const hexOrigin = structuredClone(fixture);
  hexOrigin.publisher.jobId = fixture.publisher.jobId.replace(fixture.publisher.origin, `0x${fixture.publisher.originHex}`);
  differ(fixture.publisher.jobId, hexOrigin.publisher.jobId, 'hex origin');
  check(verifyRecorded(hexOrigin).checks.step1.ok, 'step 1 rejected the hex form of the same origin');
  const wrongHex = structuredClone(fixture);
  wrongHex.publisher.jobId = fixture.publisher.jobId.replace(fixture.publisher.origin, `0x${'ab'.repeat(32)}`);
  differ(fixture.publisher.jobId, wrongHex.publisher.jobId, 'wrong hex origin');
  check(!verifyRecorded(wrongHex).checks.step1.ok, 'step 1 accepted a different hex origin');
  const otherDigest = structuredClone(fixture);
  otherDigest.publisher.artifactDigest = `sha256:${'ab'.repeat(32)}`;
  differ(fixture.publisher.artifactDigest, otherDigest.publisher.artifactDigest, 'published digest');
  check(!verifyRecorded(otherDigest).checks.step2.ok, 'step 2 accepted a published digest that differs from the recorded SHA-256');
  const droppedRevocation = structuredClone(fixture);
  const revocationWas = droppedRevocation.reads.attestation.chainRevokedSerials;
  delete droppedRevocation.reads.attestation.chainRevokedSerials;
  differ(revocationWas, droppedRevocation.reads.attestation.chainRevokedSerials, 'chain revocation read');
  check(!verifyRecorded(droppedRevocation).checks.step3Revocation.ok, 'step 3 accepted a missing chain revocation read');
  const chainRevoked = structuredClone(fixture);
  chainRevoked.reads.attestation.chainRevokedSerials = ['01'];
  differ(fixture.reads.attestation.chainRevokedSerials, chainRevoked.reads.attestation.chainRevokedSerials, 'chain revocation list');
  check(!verifyRecorded(chainRevoked).checks.step3Revocation.ok, 'step 3 accepted a serial on StoredRevokedCertificate');
  const absentAttestation = structuredClone(fixture);
  absentAttestation.reads.attestation.atAcknowledgement.present = false;
  differ(fixture.reads.attestation.atAcknowledgement.present, absentAttestation.reads.attestation.atAcknowledgement.present, 'stored attestation');
  check(!verifyRecorded(absentAttestation).checks.step3Stored.ok, 'step 3 accepted a processor with no StoredAttestation at the acknowledgement block');
  const hello = Buffer.from('hello world\n');
  check(cidV0(hello) === 'QmT78zSuBmuS4z925WZfrqQ1qHaJ56DQaTfyMUF7F8ff5o', 'CIDv0 of hello world is wrong');
  const changedHello = Buffer.from('hello worle\n');
  check(cidV0(changedHello) !== cidV0(hello) && sha256Hex(changedHello) !== sha256Hex(hello), 'a changed byte did not change the CID and SHA-256');
  check(blake2b256Hex(Buffer.alloc(0)) === '0e5751c026e543b2e8ab2eb06099daa1d1e5df47778f7787faab45cdf12fe3a8', 'BLAKE2b-256 of the empty string is wrong');
  check(cidV0(Buffer.alloc(262144, 1)).startsWith('Qm'), 'a 262144-byte artifact was refused');
  let refusedMultiChunk = false;
  try {
    cidV0(Buffer.alloc(262145, 1));
  } catch (error) {
    refusedMultiChunk = /multi-chunk/.test(error.message);
  }
  check(refusedMultiChunk, 'a 262145-byte artifact was not refused as multi-chunk');
  for (const token of ['5447854', '5447858', 'extrinsic 68', '81eb8a4001c87f381e100cf7bd1013087e300e9f554c91f090997ad629e585ae', 'per application release', 'many consecutive jobs', ':::info Preview']) {
    check(page.includes(token), `verify-job-keys omits ${token}`);
  }
  // BKLG-20261121-azof: the public-read section replaced the no-endpoint sentence.
  check(!page.includes('serves no public endpoint'), 'verify-job-keys still says Liskov serves no public endpoint');
  check(!capabilitiesPage.includes('serves no public endpoint'), 'capabilities still says Liskov serves no public endpoint');
  // BKLG-20261121-stdj: the page tells a publisher to pin the launch account.
  const pinHeading = "## Pin the application's launch account";
  const pinStart = page.indexOf(pinHeading);
  const pinEnd = pinStart === -1 ? -1 : page.indexOf('\n## ', pinStart + 1);
  check(pinStart !== -1 && pinEnd > pinStart, 'verify-job-keys omits the launch-account pin heading');
  const pinSection = pinStart === -1 ? '' : page.slice(pinStart, pinEnd);
  for (const token of ['SS58', 'launch account', '--expected-origin']) {
    check(pinSection.includes(token), `launch-account section omits ${token}`);
  }
  check(
    page.includes('[That the launch account belongs to this application](#pin-the-applications-launch-account)'),
    'verify-job-keys does not link the launch-account row to the pin section',
  );
  check(
    page.indexOf('## What this does not prove') < pinStart && pinStart < page.indexOf('## One key per application release per processor'),
    'launch-account section is not between the limits and the one-key section',
  );
  check(capabilitiesPage.includes('--expected-origin'), 'capabilities omits --expected-origin');
  check(!/renewal[\s\S]{0,80}new keys|new job gets new keys/i.test(page), 'verify-job-keys says a renewal or a new job gets new keys');
  check(!/hardware-backed/i.test(page), 'verify-job-keys says hardware-backed');
  check(!/hardware-backed/i.test(readme), 'verify-job-key README says hardware-backed');
  // BKLG-20261121-stdj: optional expectedOrigins on the same unmodified fixture.
  const expectPinned = (result, label) => {
    check(result.ok === true, `${label} was not ok`);
    check(result.launchAccountPinned === true, `${label} was not marked pinned`);
    check(result.checks.launchAccount?.ok === true, `${label} did not pass launchAccount`);
  };
  expectPinned(verifyRecorded(fixture, {expectedOrigins: [fixture.publisher.origin]}), 'pinned SS58 origin');
  expectPinned(verifyRecorded(fixture, {expectedOrigins: [`0x${fixture.publisher.originHex}`]}), 'pinned 0x origin');
  expectPinned(
    verifyRecorded(fixture, {expectedOrigins: [`0x${'cd'.repeat(32)}`, fixture.publisher.origin]}),
    'pinned list with another valid account',
  );
  const otherOrigin = verifyRecorded(fixture, {expectedOrigins: [`0x${'ab'.repeat(32)}`]});
  check(otherOrigin.ok === false, 'a different launch account was accepted');
  check(otherOrigin.launchAccountPinned === true, 'a different launch account was not marked pinned');
  check(otherOrigin.checks.launchAccount?.ok === false, 'a different launch account passed launchAccount');
  for (const name of ['step1', 'step2', 'step3Chain', 'step3Validity', 'step3Revocation', 'step3Stored', 'step3Account']) {
    check(otherOrigin.checks[name].ok === true, `pin failure cleared ${name}`);
  }
  for (const name of Object.keys(passed.checks)) {
    check(JSON.stringify(otherOrigin.checks[name]) === JSON.stringify(passed.checks[name]), `pin failure changed ${name}`);
  }
  const unparseable = verifyRecorded(fixture, {expectedOrigins: ['not-an-account']});
  check(unparseable.checks.launchAccount?.ok === false, 'an unparseable launch account passed');
  check(unparseable.checks.launchAccount?.reason?.includes('not-an-account'), 'unparseable launch account reason omits the entry');
  const unparseableMatch = verifyRecorded(fixture, {expectedOrigins: ['not-an-account', fixture.publisher.origin]});
  check(unparseableMatch.checks.launchAccount?.ok === false, 'an unparseable entry passed beside a match');
  check(unparseableMatch.checks.launchAccount?.reason?.includes('not-an-account'), 'mixed unparseable reason omits the entry');
  const unpinned = verifyRecorded(fixture);
  const emptyPin = verifyRecorded(fixture, {expectedOrigins: []});
  check(unpinned.launchAccountPinned === false, 'one-argument result was pinned');
  check(!Object.hasOwn(unpinned.checks, 'launchAccount'), 'one-argument result has launchAccount');
  check(emptyPin.launchAccountPinned === false, 'empty pin list was pinned');
  check(!Object.hasOwn(emptyPin.checks, 'launchAccount'), 'empty pin list has launchAccount');
  check(emptyPin.ok === unpinned.ok, 'empty pin list changed ok');
  check(emptyPin.registrationBlock === unpinned.registrationBlock, 'empty pin list changed registrationBlock');
  check(emptyPin.acknowledgementBlock === unpinned.acknowledgementBlock, 'empty pin list changed acknowledgementBlock');
  check(JSON.stringify(emptyPin.checks) === JSON.stringify(unpinned.checks), 'empty pin list changed checks');
  // BKLG-20261121-stdj: the CLI refuses a flag that names no account. The library
  // cases above keep an empty list unpinned.
  const scriptPath = join(root, 'examples/liskov-v1/verify-job-key/verify-job-key.mjs');
  for (const raw of ['', ' ', ',']) {
    const run = spawnSync(process.execPath, [scriptPath, '--fixture', fixturePath, '--expected-origin', raw], {encoding: 'utf8'});
    check(run.status !== 0, `empty --expected-origin ${JSON.stringify(raw)} exited ${run.status}`);
    check(String(run.stderr).includes('Missing --expected-origin'), `empty --expected-origin ${JSON.stringify(raw)} did not report a missing pin`);
  }
  const sibling = structuredClone(fixture);
  sibling.publisher.sequence = '409697';
  sibling.publisher.jobId = sibling.publisher.jobId.replaceAll('409696', '409697');
  sibling.reads.storedMatches.jobId = sibling.reads.storedMatches.jobId.replaceAll('409696', '409697');
  sibling.reads.acknowledgementExtrinsic.args.job_id[1] = '409,697';
  differ(fixture.publisher.sequence, sibling.publisher.sequence, 'second job number');
  check(verifyRecorded(fixture).checks.step1.ok && verifyRecorded(sibling).checks.step1.ok, 'step 1 rejected the same key on a second job');
  const verifyResult = entryRouteGithubPage.split('## 7. Verify the result')[1]?.split('\n## ')[0] ?? '';
  const publisherPreview = /^:::info Optional preview\n[\s\S]*?^:::[ \t]*$/m.exec(verifyResult)?.[0] ?? '';
  check(
    publisherPreview.includes('../operate/verify-job-keys.md') && publisherPreview.includes(jobProvenanceVersion),
    'GitHub verification step omits the optional job-key preview link or its CLI version',
  );
  for (const file of files) {
    const id = idFor(file);
    if (!id.startsWith('get-started/')) continue;
    const content = readFileSync(file, 'utf8');
    const defaultPath = id === 'get-started/github' ? content.replace(publisherPreview, '') : content;
    check(!defaultPath.includes('verify-job-keys'), `${id} links job-key verification from the default Get started path`);
    check(!content.includes('verification publish'), `${id} mentions verification publish`);
  }
}

if (errors.length > 0) {
  console.error(`Liskov docs checks failed (${errors.length}):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`Liskov docs checks passed: ${files.length} pages, ${redirectSources.size} redirects, fixtures and retrieval map verified.`);

// BKLG-20260904-1s9e: the Checkout pause copy stays.
const checkoutPausePage = readFileSync(new URL("../docs/liskov/troubleshooting/account-funding.md", import.meta.url), "utf8");
for (const literal of ["checkout_admission_disabled", "stripe_webhook_not_configured", "Previously paid purchases"]) {
  if (!checkoutPausePage.includes(literal)) throw new Error(`Checkout pause contract missing: ${literal}`);
}
