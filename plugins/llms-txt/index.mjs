import {mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname, join, relative} from 'node:path';

import releaseGatedIds from '../../scripts/liskov-release-gated-pages.json' with {type: 'json'};

// Resolve the same docs plugin and parsers the classic preset already installs.
const require = createRequire(import.meta.url);
const presetRequire = createRequire(require.resolve('@docusaurus/preset-classic'));
export const docsPluginPath = presetRequire.resolve('@docusaurus/plugin-content-docs');
const docsRequire = createRequire(docsPluginPath);
const {escapeMarkdownHeadingIds} = docsRequire('@docusaurus/utils');
const mdxRequire = createRequire(docsRequire.resolve('@docusaurus/mdx-loader'));
const {createProcessor} = mdxRequire('@mdx-js/mdx');
const {default: frontmatter} = mdxRequire('remark-frontmatter');
const {default: gfm} = mdxRequire('remark-gfm');
const {default: comment} = mdxRequire('@slorber/remark-comment');

const summary = 'Guides and reference for building, deploying, and operating applications with Liskov.';

function sidebarDocIds(items) {
  return items.flatMap((item) => {
    if (item.type === 'doc' || item.type === 'ref') return [item.id];
    if (item.type !== 'category') return [];
    return [
      ...(item.link?.type === 'doc' ? [item.link.id] : []),
      ...sidebarDocIds(item.items),
    ];
  });
}

function orderedDocs(version) {
  const published = version.docs.filter(({frontMatter}) => !frontMatter.draft && !frontMatter.unlisted);
  const byId = new Map(published.map((doc) => [doc.id, doc]));
  const sidebarIds = sidebarDocIds(version.sidebars.liskovSidebar);
  const orderedIds = new Set([...sidebarIds, ...releaseGatedIds].filter((id) => byId.has(id)));
  const missing = published.filter(({id}) => !orderedIds.has(id));
  if (missing.length) {
    throw new Error(`llms-txt: published pages missing from the Liskov sidebar: ${missing.map(({id}) => id).join(', ')}`);
  }
  return [...orderedIds].map((id) => byId.get(id));
}

function markdownBody(source, processor, headingIds) {
  const edits = [];
  // Mask legacy heading IDs for the MDX parser without shifting source offsets.
  const parseable = headingIds
    ? source.replace(/^#{1,6}(?!#).*/gm, (line) =>
        escapeMarkdownHeadingIds(line) === line ? line : line.replace('{#', '｛#'))
    : source;

  function visit(node) {
    const {position, children = [], type} = node;
    if (type === 'mdxJsxFlowElement' || type === 'mdxJsxTextElement') {
      if (children.length) {
        edits.push([position.start.offset, children[0].position.start.offset]);
        children.forEach(visit);
        edits.push([children.at(-1).position.end.offset, position.end.offset]);
      } else {
        edits.push([position.start.offset, position.end.offset]);
      }
    } else if (['yaml', 'comment', 'mdxjsEsm', 'mdxFlowExpression', 'mdxTextExpression'].includes(type)) {
      edits.push([position.start.offset, position.end.offset]);
    } else {
      children.forEach(visit);
    }
  }

  visit(processor.parse(parseable));
  // Retain the original Markdown, including table alignment and code fences.
  let body = '';
  let offset = 0;
  for (const [start, end] of edits) {
    body += source.slice(offset, start);
    offset = end;
  }
  return (body + source.slice(offset)).replace(/^(?:[ \t]*\r?\n)+/, '').trimEnd();
}

function indexTitle(title) {
  return title.replace(/[\\[\]]/g, '\\$&');
}

export async function writeLlmsFiles({siteDir, siteConfig, outDir, version}) {
  const mdx = createProcessor({
    remarkPlugins: [frontmatter, gfm, [comment, {ast: true}]],
  });
  const pages = await Promise.all(orderedDocs(version).map(async (doc) => {
    const {title, description} = doc.frontMatter;
    if (!title?.trim() || !description?.trim()) {
      throw new Error(`llms-txt: ${doc.id} needs a front matter title and description`);
    }
    const canonical = new URL(doc.permalink, siteConfig.url);
    const markdown = new URL(canonical);
    markdown.pathname = canonical.pathname.replace(/\/$/, '') + '.md';
    const filePath = join(siteDir, doc.source.replace(/^@site\//, ''));
    const source = await readFile(filePath, 'utf8');
    let body;
    try {
      body = markdownBody(source, mdx, siteConfig.markdown.mdx1Compat.headingIds);
    } catch (error) {
      throw new Error(`llms-txt: could not read Markdown for ${doc.id}`, {cause: error});
    }
    return {
      title,
      description: description.trim().replace(/\s*\r?\n\s*/g, ' '),
      canonical: canonical.href,
      markdown: markdown.href,
      path: markdown.pathname.slice(1),
      body,
    };
  }));

  const index = [
    '# PROOF documentation',
    `> ${summary}`,
    '## Liskov',
    pages.map(({title, markdown, description}) =>
      `- [${indexTitle(title)}](${markdown}): ${description}`).join('\n'),
  ];
  const full = [
    '# PROOF documentation',
    ...pages.map(({title, canonical, body}) => `## ${title}\n\n<${canonical}>\n\n${body}`),
  ];
  const files = new Map([
    ['llms.txt', index.join('\n\n') + '\n'],
    ['llms-full.txt', full.join('\n\n') + '\n'],
  ]);
  for (const {path, body} of pages) {
    if (files.has(path)) throw new Error(`llms-txt: duplicate output path ${path}`);
    files.set(path, body + '\n');
  }

  for (const [path, content] of files) {
    const target = join(outDir, path);
    await mkdir(dirname(target), {recursive: true});
    await writeFile(target, content, {encoding: 'utf8', flag: 'wx'});
  }
  for (const [path, content] of files) {
    if (await readFile(join(outDir, path), 'utf8') !== content) {
      throw new Error(`llms-txt: incomplete output ${path}`);
    }
  }
  for (const entry of await readdir(outDir, {recursive: true, withFileTypes: true})) {
    const path = relative(outDir, join(entry.parentPath, entry.name));
    if (!entry.isDirectory() && /^(?:liskov|baran)(?:\/.*)?\.md$/.test(path) && !files.has(path)) {
      throw new Error(`llms-txt: unexpected Markdown output ${path}`);
    }
  }
}

export default function llmsTxt() {
  return {
    name: 'llms-txt',
    async postBuild({plugins, siteDir, siteConfig, outDir}) {
      const docs = plugins.find(({name, options}) =>
        name === 'docusaurus-plugin-content-docs' && options.id === 'liskov');
      const version = docs?.content.loadedVersions.find(({versionName}) => versionName === 'current');
      if (!version) throw new Error('llms-txt: Liskov docs were not loaded');
      await writeLlmsFiles({siteDir, siteConfig, outDir, version});
    },
  };
}
