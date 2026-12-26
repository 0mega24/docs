// Runs sync.mjs on small projects, in a copy of this folder.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';

const site = join(import.meta.dirname, '..');
const svg = (box) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"/>`;
const brand = (own) => ({ 'docs/brand/brand.json': JSON.stringify(own) });

// `pages`: the pages of the one chapter, `more`: other fields of site.json.
function run(t, files, pages = ['a'], more = {}, config = {}) {
	const dir = mkdtempSync(join(tmpdir(), 'docs-sync-'));
	t.after(() => rmSync(dir, { recursive: true }));
	for (const f of ['sync.mjs', 'config.mjs', 'palette.mjs', 'brand.mjs', 'project.mjs', 'src/video.mjs']) cpSync(join(site, f), join(dir, 'site', f));
	const all = { 'docs/a.md': '# A\n', 'docs/site.json': JSON.stringify({ title: 'x', description: 'What it is.', chapters: [{ title: 'Start', pages }], ...more }), ...files };
	for (const [name, text] of Object.entries(all)) {
		mkdirSync(dirname(join(dir, 'src', name)), { recursive: true });
		writeFileSync(join(dir, 'src', name), text);
	}
	chmodSync(join(dir, 'src/docs'), 0o555);
	const sync = () =>
		spawnSync('node', ['site/sync.mjs'], {
			cwd: dir,
			encoding: 'utf8',
			env: { ...process.env, DOCS_CONFIG_JSON: JSON.stringify({ kind: 'project', path: '/x/', repo: 'o/x', branch: 'main', ...config }), DOCS_SRC: join(dir, 'src') },
		});
	const { status, stderr, stdout } = sync();
	// Read-only during the run, as in the Nix store.
	chmodSync(join(dir, 'src/docs'), 0o755);
	const at = (f) => join(dir, 'site/src/content/docs', f);
	const read = (f) => readFileSync(join(dir, 'site', f), 'utf8');
	return { status, stderr, stdout, dir, sync, at, read, has: (f) => existsSync(join(dir, 'site', f)), page: (f) => readFileSync(at(f), 'utf8') };
}
const works = (...args) => {
	const r = run(...args);
	assert.equal(r.stderr, '');
	return r;
};
const fails = (t, message, ...args) => {
	const r = run(t, ...args);
	assert.equal(r.status, 1);
	assert.match(r.stderr, message);
};

test('links go to the page, or to GitHub for what is not published', (t) => {
	const files = {
		'docs/a.md': '# A\n[b](guides/B.md#h) [n](notes.md) [src](../src/) [web](https://e.com/x.md) <a href="guides/B.md">b</a>\n',
		'docs/guides/B.md': '# B\n[back](../a.md "t") [c](../../CHANGELOG.md)\n',
		'docs/notes.md': '# Notes\n',
		'CHANGELOG.md': '# Changelog\n',
		'src/main.c': '',
	};
	const r = works(t, files, ['a', { page: 'guides/', title: 'Guides' }, '../CHANGELOG.md']);
	const a = r.page('a.md');
	assert.match(a, /\[b\]\(\/x\/guides\/b\/#h\)/);
	assert.match(a, /\[n\]\(https:\/\/github\.com\/o\/x\/blob\/HEAD\/docs\/notes\.md\)/);
	assert.match(a, /\[src\]\(https:\/\/github\.com\/o\/x\/tree\/HEAD\/src\/\)/);
	assert.match(a, /\[web\]\(https:\/\/e\.com\/x\.md\)/);
	assert.match(a, /<a href="\/x\/guides\/b\/">/);
	assert.match(r.page('guides/B.md'), /slug: guides\/b\n[\s\S]*\[back\]\(\/x\/a\/ "t"\) \[c\]\(\/x\/changelog\/\)/);
	assert.equal(r.has('src/content/docs/notes.md'), false);
	const staging = works(t, files, ['a', 'guides/b'], {}, { branch: 'staging', path: '/staging/x/' });
	assert.match(staging.page('a.md'), /\/staging\/x\/guides\/b\/#h[\s\S]*blob\/staging\/docs\/notes\.md/);
});

test('code and pictures stay as written, a short note goes to the margin, a long one stays', (t) => {
	const code = '```md\n[x](gone.md)\n> [!NOTE]\n> n\n```\n';
	const r = works(t, { 'docs/a.md': `# A\n${code}\`[y](gone.md)\` ![p](p.png)\n\n> [!WARNING]\n> Hot.\n\n> [!TIP]\n> - one\n`, 'docs/p.png': '' });
	assert.ok(r.page('a.md').includes(code));
	assert.ok(r.page('a.md').includes('`[y](gone.md)` ![p](p.png)'));
	assert.match(r.page('a.md'), /<div class="margin">\n\n:::caution\[Careful\]\nHot\.\n:::\n\n<\/div>/);
	assert.match(r.page('a.md'), /<\/div>\n\n:::tip\[Tip\]\n- one\n:::/);
	assert.ok(r.has('src/content/docs/p.png'));
});

test('a link to a video alone on its line is a player with its still picture', (t) => {
	const r = works(t, { 'docs/a.md': '# A\n\n[The "new" view](media/v.mp4)\n\nSee [it](media/v.mp4).\n', 'docs/media/v.mp4': 'v', 'docs/media/v.webp': 'w' });
	assert.match(r.page('a.md'), /<docs-video[^>]*><video [^>]*src="\/x\/docs\/media\/v\.mp4" poster="\/x\/docs\/media\/v\.webp" aria-label="The &quot;new&quot; view"/);
	assert.match(r.page('a.md'), /See \[it\]\(https:\/\/github/);
	assert.ok(r.has('public/docs/media/v.mp4') && r.has('public/docs/media/v.webp'));
});

test('the card has the first pages, and the first page has the text of site.json', (t) => {
	const r = works(t, { 'docs/index.md': '# X\n\nMore text.\n' }, [{ page: 'a', title: 'Begin', about: 'First' }, { link: 'https://e.com', title: 'Out' }]);
	assert.deepEqual(JSON.parse(r.read('public/card.json')), { title: 'x', description: 'What it is.', path: '/x/', pages: [{ title: 'Begin', slug: 'a' }] });
	assert.equal(JSON.parse(r.read('src/generated/site.json')).headline, 'What it is');
	assert.equal(JSON.parse(works(t, {}, ['a'], { command: 'x --help' }).read('src/generated/site.json')).command, 'x --help');
	assert.match(r.page('index.md'), /hero: \{\}\n---\n+More text\./);
});

test('without a brand there are stand-ins, and the build says what is missing', (t) => {
	const r = works(t, {});
	assert.match(r.read('public/brand/mark.svg'), /<path /);
	assert.match(r.stdout, /no brand file yet.*logo-light\.svg.*preview\.png/);
	const own = works(t, { 'docs/brand/mark.svg': svg('0 0 8 8'), 'docs/brand/mark.svg~': '', 'docs/brand/.brand.json.swp': '', 'docs/brand/logo.kra': '', ...brand({ link: { light: '#7b3f8c', dark: '#cba6e0' }, headings: 'Outfit' }) });
	assert.equal(own.read('public/brand/mark.svg'), svg('0 0 8 8'));
	assert.match(own.read('src/generated/palette.css'), /--docs-link: #7b3f8c;[\s\S]*--docs-link: #cba6e0;[\s\S]*'Outfit Variable'/);
	assert.match(own.read('src/generated/headings.css'), /outfit/);
});

test('a wrong brand file fails the build', (t) => {
	fails(t, /mark\.svg: the shape is 2\.00 wide to 1 high, it must be 1\.00 to 1/, { 'docs/brand/mark.svg': svg('0 0 16 8') });
	fails(t, /banner-light\.svg: the <svg> has no viewBox/, { 'docs/brand/banner-light.svg': '<svg/>' });
	fails(t, /icon\.svg: no such brand file; the names are logo-light\.svg/, { 'docs/brand/icon.svg': svg('0 0 8 8') });
	fails(t, /come together/, { 'docs/brand/logo-light.svg': svg('0 0 8 8') });
	fails(t, /no setting "colour"/, brand({ colour: 1 }));
	fails(t, /no font "Comic Sans"; the fonts are Crimson Pro/, brand({ headings: 'Comic Sans' }));
	fails(t, /link\.dark is not a color/, brand({ link: { light: '#3a5f80' } }));
	fails(t, /accent\.light \(#ffcc00\) has a contrast of 1\.\d+ with the page, it needs 4\.5/, brand({ accent: { light: '#ffcc00', dark: '#ffcc00' } }));
	fails(t, /"demo" in docs\/site\.json must say what it shows/, { 'docs/brand/demo.gif': '' });
	fails(t, /there is no docs\/brand\/demo\.mp4/, {}, ['a'], { demo: 'The view' });
});

test('a folder adds the pages that no entry names', (t) => {
	const r = works(t, { 'docs/g.md': '# G\n', 'docs/g/b.md': '# B\n', 'docs/g/c.md': '# C\n' }, ['g', { page: 'g/', title: 'More' }, 'g/c']);
	assert.deepEqual(JSON.parse(r.read('src/generated/site.json')).chapters[0].items[1].pages, [{ title: 'B', slug: 'g/b' }]);
});

test('a mistake fails the build with its place', (t) => {
	fails(t, /docs\/a\.md: link to gone\.md, which does not exist/, { 'docs/a.md': '# A\n[a](gone.md)\n' });
	fails(t, /docs\/a\.md: link to gone\.png, which does not exist/, { 'docs/a.md': '# A\n![a](gone.png)\n' });
	fails(t, /which does not exist/, { 'docs/a.md': '# A\n[a](../../etc)\n' });
	fails(t, /docs\/a\.md: no "# title" line/, { 'docs/a.md': 'no title\n' });
	fails(t, /there is no page docs\/gone\.md/, {}, ['gone']);
	fails(t, /two entries lead to the page "a"/, {}, ['a', 'a']);
	fails(t, /the folder "guides\/" needs a title/, { 'docs/guides/b.md': '# B\n' }, ['guides/']);
	fails(t, /no field "tagline"; the fields are title/, {}, ['a'], { tagline: 'x' });
	fails(t, /"\.\.\/\.\.\/x\.md" is no \.md file of this repo/, {}, ['../../x.md']);
	fails(t, /docs\/site\.json: .*JSON/, { 'docs/site.json': '{,}' });
});

test('the start page has the cards, the lab list is another page', (t) => {
	const cards = [{ title: 'x', description: 'd', path: '/x/', pages: [] }];
	assert.equal(JSON.parse(works(t, {}, [], {}, { kind: 'list', path: '/', cards }).read('src/generated/site.json')).lab, false);
	assert.equal(JSON.parse(works(t, {}, [], {}, { kind: 'list', path: '/lab/', cards }).read('src/generated/site.json')).lab, true);
});

test('a second run touches only what changed', (t) => {
	const r = works(t, { 'docs/b.md': '# B\n' }, ['a', 'b']);
	const before = statSync(r.at('a.md'), { bigint: true }).mtimeNs;
	writeFileSync(join(r.dir, 'src/docs/b.md'), '# B\nNew.\n');
	writeFileSync(r.at('old.md'), 'gone from the project');
	assert.equal(r.sync().status, 0);
	assert.equal(statSync(r.at('a.md'), { bigint: true }).mtimeNs, before);
	assert.match(r.page('b.md'), /New\./);
	assert.equal(existsSync(r.at('old.md')), false);
});
