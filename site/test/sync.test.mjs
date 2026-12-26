// Runs sync.mjs on small projects, in a copy of this folder.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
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
	for (const f of ['sync.mjs', 'config.mjs', 'palette.mjs', 'brand.mjs', 'project.mjs', 'src/video.mjs', 'src/reference.mjs']) cpSync(join(site, f), join(dir, 'site', f));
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
			env: { ...process.env, DOCS_CONFIG_JSON: JSON.stringify({ kind: 'project', path: '/x/', repo: 'o/x', branch: 'main', ...config }), DOCS_SRC: join(dir, 'src'), DOCS_MEDIA: existsSync(join(dir, 'src/.media')) ? join(dir, 'src/.media') : '' },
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

test('a clip can be on the branch media, with a still and a small copy', (t) => {
	const at = 'https://github.com/o/x/blob/media';
	const files = { 'docs/a.md': `# A\n\n[Tiles](${at}/t-web.mp4)\n\n[![](https://github.com/o/x/raw/media/t-still.jpg)](a.md)\n`, '.media/t-web.mp4': '', '.media/t-web.av1.mp4': '', '.media/t-still.jpg': '' };
	const r = works(t, files);
	const a = r.page('a.md');
	symlinkSync(join(r.dir, 'src/.media'), join(r.dir, 'site/public/media'));
	assert.equal(r.sync().status, 0);
	assert.ok(r.has('public/media/t-web.mp4'), 'a sync leaves the clips alone');
	assert.match(a, /poster="\/x\/media\/t-still\.jpg" aria-label="Tiles"><source src="\/x\/media\/t-web\.av1\.mp4"[^>]*><source src="\/x\/media\/t-web\.mp4"/);
	assert.match(a, /\[!\[\]\(\/x\/media\/t-still\.jpg\)\]\(\/x\/a\/\)/);
	fails(t, /gone\.mp4, which is not on the branch media/, { ...files, 'docs/a.md': `# A\n[t](${at}/gone.mp4)\n` });
	fails(t, /not on the branch media/, { 'docs/a.md': `# A\n[t](${at}/t-web.mp4)\n` });
});

test('what a demo shows has the text of the reference, and the row leads back', (t) => {
	const files = {
		'docs/a.md': '# Look\n\nShows: [`blur.on`](ref.md#blur), [`node --swap`](ref.md#node), [`other`](ref.md)\n\n```sh\nx\n```\n',
		'docs/ref.md': '# Ref\n\n## Blur\n\n| Setting | What |\n|---|---|\n| `blur.on` | Turns [it](a.md) on. More. |\n\n## Node\n\n| Flag | What |\n|---|---|\n| `-s`, `--swap` | Swaps |\n| `blur.on` | Not this |\n',
	};
	const r = works(t, files, ['a', 'ref']);
	assert.match(r.page('a.md'), /<div class="in-demo">.*<a href="\/x\/ref\/#row-blur-blur-on"><code>blur\.on<\/code><\/a><\/dt><dd>Turns it on\.<\/dd>.*#row-node--s"><code>node --swap<\/code><\/a><\/dt><dd>Swaps<\/dd>.*<a href="\/x\/ref\/"><code>other/);
	assert.match(r.page('a.md'), /<\/div>\n\n```sh/);
	assert.match(r.page('ref.md'), /\| <span id="row-blur-blur-on"><\/span>`blur\.on` \| Turns \[it\]\(\/x\/a\/\) on\. More\. Shown in \[Look\]\(\/x\/a\/\)\. \|/);
	assert.match(r.page('ref.md'), /\n\| `blur\.on` \| Not this \|/);
	assert.match(r.page('ref.md'), /\| Swaps\. Shown in/);
	const more = works(
		t,
		{
			'docs/a.md': '# A\n\nShows: [`Super+Q`](ref.md#keys), [`x go [NAME]`](ref.md#keys), [`b.lua`](ref.md#blua), [`tiled`](ref.md#keys)\n\nText\n\nShows: [`own`](#own)\n\n## own\n',
			'docs/ref.md': '# Ref\n\n## Keys\n\n```sh\nx go [NAME]   # goes there\n# no heading\n```\n\n| Key | What |\n|---|---|\n| Super+Q | Close |\n| Tiled | A tile |\n\n## b.lua\n\nThe borders. More.\n',
		},
		['a', 'ref'],
	).page('a.md');
	assert.match(more, /Super\+Q<\/code><\/a><\/dt><dd>Close<.*<dd>goes there<.*<dd>The borders\.<.*<dd>A tile</);
	assert.ok(!more.includes('<code>own') && !more.includes('Shows:'));
	fails(t, /Shows: `x` must link to a page of this site/, { 'docs/a.md': '# A\n\nShows: [`x`](notes.md)\n', 'docs/notes.md': '# N\n' });
});

test('blocks with a tab become tabs, and "show" puts a file on the page', (t) => {
	const lua = '```lua tab="Lua"\na = 1\n```';
	const r = works(t, { 'docs/a.md': `# A\n\n${lua}\n\n\`\`\`nix tab="Nix"\na = 1;\n\`\`\`\n\nText.\n\n${lua}\n\n[b.lua](../ex/b.lua "show")\n`, 'ex/b.lua': '-- [no](link.md)\n```\n' });
	const a = r.page('a.md');
	assert.equal(a.match(/<docs-tabs>/g).length, 1);
	assert.match(a, /<docs-tabs>\n<div data-tab="Lua">\n\n```lua[\s\S]*<div data-tab="Nix">[\s\S]*<\/docs-tabs>\n\nText\.\n\n```lua/);
	assert.ok(a.includes('````lua title="b.lua"\n-- [no](link.md)\n```\n````'));
});

test('an address that a page had before leads to it', (t) => {
	const r = works(t, { 'docs/b.md': '# B\n' }, ['a', 'b'], { moved: { 'docs/*': '*', old: 'b' } });
	assert.match(r.read('public/docs/a/index.html'), /location\.replace\("\/x\/a\/" \+ location\.hash\)/);
	assert.match(r.read('public/old/index.html'), /url=\/x\/b\//);
	fails(t, /there is no page "gone"/, {}, ['a'], { moved: { old: 'gone' } });
	fails(t, /there is a page at "a"/, { 'docs/b.md': '# B\n' }, ['a', 'b'], { moved: { a: 'b' } });
	fails(t, /"\.\.\/x" and "a" must be addresses/, {}, ['a'], { moved: { '../x': 'a' } });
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
