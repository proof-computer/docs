import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join, relative, resolve} from 'node:path';
import test from 'node:test';

import releaseGatedIds from '../../scripts/liskov-release-gated-pages.json' with {type: 'json'};
import {docsPluginPath, writeLlmsFiles} from './index.mjs';

const require = createRequire(import.meta.url);
const {loadSite} = require('@docusaurus/core/lib/server/site');
const {collectSidebarDocIds} = createRequire(docsPluginPath)('@docusaurus/plugin-content-docs/lib/sidebars/utils.js');
const siteDir = resolve(import.meta.dirname, '../..');

async function temporaryDirectory(t) {
  const path = await mkdtemp(join(tmpdir(), 'proof-llms-'));
  t.after(() => rm(path, {recursive: true, force: true}));
  return path;
}

function markdownUrl(canonical) {
  return canonical.replace(/\/$/, '') + '.md';
}

function indexLinks(index) {
  return Array.from(index.matchAll(/^- .*\((https:\/\/[^)]+)\): .+$/gm), ([, url]) => url);
}

test('the writer covers the published Liskov docs in sidebar order', async (t) => {
  process.env.NODE_ENV = 'production';
  const {props} = await loadSite({siteDir});
  const docs = props.plugins.find((plugin) => plugin.options.id === 'liskov');
  const [version] = docs.content.loadedVersions;
  const sidebar = version.sidebars.liskovSidebar;
  const outDir = await temporaryDirectory(t);

  await props.plugins.find(({name}) => name === 'llms-txt').postBuild({...props, outDir});
  const index = await readFile(join(outDir, 'llms.txt'), 'utf8');
  const full = await readFile(join(outDir, 'llms-full.txt'), 'utf8');
  const entries = await readdir(outDir, {recursive: true, withFileTypes: true});
  const pages = new Map(version.docs.filter((doc) => !doc.unlisted && !doc.draft)
    .map((doc) => [doc.id, doc]));
  const ordered = [...new Set([...collectSidebarDocIds(sidebar), ...releaseGatedIds])]
    .filter((id) => pages.has(id)).map((id) => pages.get(id));

  assert.equal(ordered.length, pages.size);
  assert.match(index, /^# PROOF documentation\n\n> [^\n]+\n\n## Liskov\n/);
  assert.doesNotMatch(index, /^## Baran$/m);
  assert.deepEqual(indexLinks(index), ordered.map((doc) => markdownUrl(props.siteConfig.url + doc.permalink)));
  const markdownPaths = entries.filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => relative(outDir, join(entry.parentPath, entry.name))).sort();
  assert.deepEqual(markdownPaths, ordered.map((doc) => markdownUrl(doc.permalink).slice(1)).sort());

  let previous = -1;
  for (const doc of ordered) {
    const file = await readFile(join(outDir, markdownUrl(doc.permalink)), 'utf8');
    assert.ok(file.length > 0, doc.id);
    assert.doesNotMatch(file, /^---\r?\n/, doc.id);
    const section = `## ${doc.frontMatter.title}\n\n<${props.siteConfig.url}${doc.permalink}>\n\n${file}`;
    const offset = full.indexOf(section);
    assert.ok(offset > previous, `missing or out-of-order section: ${doc.id}`);
    previous = offset;
  }

  for (const doc of [...version.drafts, ...version.docs.filter((doc) => doc.unlisted)]) {
    assert.ok(!full.includes(`<${props.siteConfig.url}${doc.permalink}>\n\n`), doc.id);
  }

  const incomplete = structuredClone(version);
  const category = incomplete.sidebars.liskovSidebar.find((item) => item.type === 'category');
  const [removed] = category.items.splice(0, 1);
  await assert.rejects(
    writeLlmsFiles({siteDir, siteConfig: props.siteConfig, outDir, version: incomplete}),
    {message: `llms-txt: published pages missing from the Liskov sidebar: ${removed.id}`},
  );
});

test('MDX contributes its text while tables and code retain their Markdown', async (t) => {
  const root = await temporaryDirectory(t);
  const source = join(root, 'example.mdx');
  const outDir = join(root, 'build');
  const table = '| Key | Meaning |\n| :- | -: |\n| A | **Active** |';
  const code = '```mdx\n<Sample exact="yes">do not strip</Sample>\n<!-- keep me in code -->\n```';
  const content = [
    '---\ntitle: Example\ndescription: Example text\n---',
    "import Callout from './Callout';",
    '<Callout level="info">\n\n**Read this.** <strong>More.</strong>\n\n<Inner>Nested text.</Inner>\n\n</Callout>',
    '<Widget />',
    '## Legacy heading {#legacy}',
    '<!-- hidden comment -->',
    table,
    code,
  ].join('\n\n');
  await writeFile(source, content);
  await mkdir(outDir);

  const published = {
    id: 'example',
    permalink: '/liskov/example',
    source: '@site/example.mdx',
    frontMatter: {title: 'Example', description: 'Example text'},
  };
  const draft = {...published, id: 'draft', permalink: '/liskov/draft', frontMatter: {draft: true}};
  const unlisted = {...published, id: 'unlisted', permalink: '/liskov/unlisted', frontMatter: {unlisted: true}};
  const version = {
    docs: [published, draft, unlisted],
    sidebars: {liskovSidebar: [published, draft, unlisted].map(({id}) => ({type: 'doc', id}))},
  };
  await writeLlmsFiles({
    siteDir: root,
    siteConfig: {url: 'https://docs.proof.computer', markdown: {mdx1Compat: {headingIds: true}}},
    outDir,
    version,
  });

  const page = await readFile(join(outDir, 'liskov/example.md'), 'utf8');
  assert.match(page, /\*\*Read this\.\*\* More\./);
  assert.match(page, /Nested text\./);
  assert.ok(page.includes('## Legacy heading {#legacy}'));
  assert.doesNotMatch(page, /\b(?:Callout|Inner|Widget)\b|hidden comment|^title:/m);
  assert.ok(page.includes(table));
  assert.ok(page.includes(code));
  const index = await readFile(join(outDir, 'llms.txt'), 'utf8');
  assert.deepEqual(indexLinks(index), ['https://docs.proof.computer/liskov/example.md']);
  const full = await readFile(join(outDir, 'llms-full.txt'), 'utf8');
  assert.doesNotMatch(full, /\/liskov\/(?:draft|unlisted)/);
  assert.deepEqual(await readdir(join(outDir, 'liskov')), ['example.md']);
});
