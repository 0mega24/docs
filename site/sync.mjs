// Puts one project into this site: its pages, brand and pictures. The project's .md files stay plain GitHub Markdown:
// this adds the front matter (the title, from the first "# " line), turns GitHub callouts into notes, a link to a video on
// its own line into a player, and rewrites links. A link to a page of the site becomes a site link, a link to another file
// of the repo a GitHub link, and a link to nothing fails the build. src/reference.mjs has the parts that tie demos to the
// reference. Usage: node sync.mjs [--watch], with DOCS_CONFIG (or DOCS_CONFIG_JSON), DOCS_SRC, the root of the project, and
// DOCS_MEDIA, the files of its branch media, if it has one.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, watch, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { readBrand } from './brand.mjs';
import { base, config, github, home, staging } from './config.mjs';
import { css, palette } from './palette.mjs';
import { readProject } from './project.mjs';
import { rowsWithLinks, showsOf, showsToHtml } from './src/reference.mjs';
import { video } from './src/video.mjs';

const root = process.env.DOCS_SRC;
const media = process.env.DOCS_MEDIA;
const here = import.meta.dirname;
const out = join(here, 'src/content/docs');
const generated = join(here, 'src/generated');
const open = join(here, 'public');

const VIDEO = /\.(mp4|webm)$/i;
const url = (slug) => `${base}/${slug && `${slug}/`}`;

// A file of the branch media, where big clips live outside the history of main: its name, or null. GitHub shows the same link.
const MEDIA = new RegExp(`^https://(?:github\\.com/${config.repo}/(?:blob|raw)|raw\\.githubusercontent\\.com/${config.repo}(?:/refs/heads)?)/media/([^?#]+)`);
function inMedia(from, href) {
	const name = decodeURI(href.match(MEDIA)?.[1] ?? '');
	if (!name) return null;
	if (!media || name.includes('..') || !existsSync(join(media, name))) throw new Error(`${from}: link to ${href}, which is not on the branch media`);
	return name;
}

// A link of a page: [the file from the root of the repo, the anchor], or null for an address.
function target(from, href) {
	if (/^([a-z][\w+.-]*:|#|\/)/i.test(href)) return null;
	const [path, hash] = href.split('#');
	const file = posix.normalize(posix.join(posix.dirname(from), decodeURI(path)));
	if (file.startsWith('..') || !existsSync(join(root, file))) throw new Error(`${from}: link to ${href}, which does not exist`);
	return [file, hash ? `#${hash}` : ''];
}

function link(pages, from, href) {
	const clip = inMedia(from, href);
	if (clip) return `${base}/media/${encodeURI(clip)}`;
	const found = target(from, href);
	if (!found) return href;
	const [file, anchor] = found;
	const slug = pages.get(file);
	if (slug !== undefined) return url(slug) + anchor;
	const kind = statSync(join(root, file)).isDirectory() ? 'tree' : 'blob';
	return `${github}/${kind}/${staging ? 'staging' : 'HEAD'}/${encodeURI(file)}${anchor}`;
}

const NOTES = { NOTE: ['note', 'Note'], TIP: ['tip', 'Tip'], IMPORTANT: ['note', 'Important'], WARNING: ['caution', 'Careful'], CAUTION: ['danger', 'Careful'] };
// A short note stands in the margin, next to the text above it. A long one, or one with code or a list, stays in the text.
const inMargin = (body) => body.length <= 280 && !/^( {0,3}([-*+]|\d+\.) |```|~~~|\|)/m.test(body);
const callouts = (text) =>
	text.replace(/^> \[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*\n((?:>.*(?:\n|$))*)/gm, (_, kind, quoted) => {
		const body = quoted.replace(/^> ?/gm, '').trimEnd();
		const [type, title] = NOTES[kind];
		const note = `:::${type}[${title}]\n${body}\n:::`;
		return inMargin(body) ? `<div class="margin">\n\n${note}\n\n</div>\n` : `${note}\n`;
	});

// Fenced code stays as written.
const FENCE = /^( *)(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1\2[ \t]*$/gm;
const outsideCode = (text, edit) => {
	let result = '';
	let last = 0;
	for (const m of text.matchAll(FENCE)) {
		result += edit(text.slice(last, m.index)) + m[0];
		last = m.index + m[0].length;
	}
	return result + edit(text.slice(last));
};

// "[What it shows](media/clip.mp4)" alone in a paragraph. clip.webp next to it is the still picture. On the branch media a
// clip can also be NAME-web.mp4 with NAME-still.jpg, and NAME-web.av1.mp4 is a smaller copy for the browsers that play it.
const alone = (href) => new RegExp(`(?<=^|\\n\\n)\\[([^\\]\\n]+)\\]\\(${href}\\)[ \\t]*(?=\\n\\n|\\n?$)`, 'gi');
const CLIP = alone('([^)\\s]+\\.(?:mp4|webm))');
const clips = (from, text) =>
	text.replace(CLIP, (all, label, href) => {
		const clip = inMedia(from, href);
		const file = clip ?? target(from, href)?.[0];
		if (!file) return all;
		const [folder, at] = clip ? [media, `${base}/media`] : [root, base];
		const beside = (...names) => names.filter((n) => n !== file && existsSync(join(folder, n))).map((n) => `${at}/${encodeURI(n)}`)[0];
		const name = file.replace(VIDEO, '');
		return video({ src: `${at}/${encodeURI(file)}`, small: clip && beside(`${name}.av1.mp4`), poster: beside(`${name}.webp`, ...(clip ? [`${name.replace(/-web$/, '')}-still.jpg`] : [])), label });
	});

// [borders.lua](../examples/borders.lua "show") alone in a paragraph: the file itself, as code. GitHub shows the link.
const SHOWN = alone('([^)\\s]+) "show"');
const files = (from, text) =>
	text.replace(SHOWN, (_, label, href) => {
		const [file] = target(from, href) ?? [];
		if (!file) throw new Error(`${from}: "show" is for a file of this repo, not for ${href}`);
		const code = readFileSync(join(root, file), 'utf8').trimEnd();
		const fence = '`'.repeat(Math.max(3, ...[...code.matchAll(/`+/g)].map((m) => m[0].length + 1)));
		return `${fence}${posix.extname(file).slice(1) || 'text'} title="${label.replaceAll('`', '').replaceAll('"', "'")}"\n${code}\n${fence}`;
	});

// Blocks with tab="Lua", tab="Nix" and nothing between them become tabs (src/components/Tabs.astro).
const TAB = /^(`{3,})[^\n]*?\btab="([^"]+)"[^\n]*\n[\s\S]*?^\1[ \t]*$/gm;
function tabs(text) {
	const blocks = [...text.matchAll(TAB)].map((m) => ({ at: m.index, end: m.index + m[0].length, html: `<div data-tab="${m[2]}">\n\n${m[0]}\n\n</div>` }));
	const groups = [];
	for (const block of blocks) {
		const last = groups.at(-1);
		if (last && !text.slice(last.at(-1).end, block.at).trim()) last.push(block);
		else groups.push([block]);
	}
	for (const group of groups.filter((g) => g.length > 1).reverse()) text = `${text.slice(0, group[0].at)}<docs-tabs>\n${group.map((b) => b.html).join('\n')}\n</docs-tabs>${text.slice(group.at(-1).end)}`;
	return text;
}

// Inline code first, so that a link inside it is left alone. An image keeps its relative path: Astro resolves it.
const LINK = /(`+)[^`][\s\S]*?\1|(!?)\[((?:[^[\]]|\[[^\]]*\])*)\]\(([^)\s]+)((?:\s+"[^"]*")?)\)|(<a\s[^>]*?href=")([^"]+)(")/g;

// `shows`: what the "Shows:" lines of all pages name (src/reference.mjs).
export function convert(pages, from, source, shows) {
	let text = source.replaceAll('\r\n', '\n');
	let front = '';
	const own = text.match(/^---\n[\s\S]*?\n---\n/);
	if (own) {
		front = own[0];
		text = text.slice(front.length);
	} else {
		const title = text.match(/^# (.+)\n?/m);
		if (!title) throw new Error(`${from}: no "# title" line`);
		front = `---\ntitle: ${JSON.stringify(title[1].replaceAll('`', '').trim())}\n---\n\n`;
		text = (text.slice(0, title.index) + text.slice(title.index + title[0].length)).trimStart();
	}
	const links = (part) =>
		part.replace(LINK, (all, code, image, label, href, tip, tag, address, close) => {
			if (code) return all;
			if (image) {
				if (inMedia(from, href)) return `![${label}](${link(pages, from, href)}${tip})`;
				target(from, href); // fails when the picture is missing
				return all;
			}
			if (tag) return tag + link(pages, from, address) + close;
			return `[${label.startsWith('![') ? links(label) : label}](${link(pages, from, href)}${tip})`;
		});
	text = outsideCode(text, (part) => files(from, part));
	text = outsideCode(text, (part) => showsToHtml(rowsWithLinks(from, links(clips(from, callouts(part))), shows, url), shows, url));
	return front + tabs(text);
}

// Writes only what differs, so that the live preview reloads the page that changed and loses no other.
const written = new Set();
function put(file, data) {
	written.add(file);
	if (existsSync(file) && readFileSync(file).equals(Buffer.from(data))) return;
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, data);
}

// A page of our own that has no text of its own: the components draw it (src/components/Hero.astro).
const drawn = (title, more = '') => `---\ntitle: ${JSON.stringify(title)}\ntemplate: splash\nhero: {}\n${more}---\n`;

function project() {
	const brand = readBrand(root);
	const own = readProject(root);
	if (own.demo && !brand.demo) throw new Error('docs/site.json: "demo" says what the demo shows, but there is no docs/brand/demo.mp4 (or .gif, .webp, .png)');
	if (brand.demo && !own.demo) throw new Error(`docs/brand/${brand.demo}: "demo" in docs/site.json must say what it shows`);

	// Every picture in docs/ comes along, for the pages that show it; a video is served as it is, with its still picture.
	for (const file of readdirSync(join(root, 'docs'), { recursive: true })) {
		const from = join(root, 'docs', file);
		if (file.startsWith('brand/')) {
			if (statSync(from).isFile() && !file.endsWith('.json')) put(join(open, file), readFileSync(from));
		} else if (VIDEO.test(file)) {
			put(join(open, 'docs', file), readFileSync(from));
			const still = file.replace(VIDEO, '.webp');
			if (existsSync(join(root, 'docs', still))) put(join(open, 'docs', still), readFileSync(join(root, 'docs', still)));
		}
		if (/\.(svg|png|jpe?g|gif|webp|avif)$/i.test(file)) put(join(out, file), readFileSync(from));
	}
	if (!own.pages.has('docs/index.md')) put(join(out, 'index.md'), drawn(own.title));
	const texts = new Map([...own.pages.keys()].map((source) => [source, readFileSync(join(root, source), 'utf8')]));
	const shows = showsOf(texts, own.pages, outsideCode);
	for (const [source, slug] of own.pages) {
		const text = convert(own.pages, source, texts.get(source), shows);
		// A page keeps its folder and its name as written, so that its pictures stay where it looks for them.
		if (slug) put(join(out, source.startsWith('docs/') ? source.slice(5) : `${slug}.md`), text.replace('---\n', `---\nslug: ${slug}\n`));
		else put(join(out, 'index.md'), text.replace(/^---\n[\s\S]*?\n---\n/, drawn(own.title)));
	}

	// An address that a page had before leads to where it is now, with the same heading.
	for (const [old, slug] of own.moved) put(join(open, old, 'index.html'), movedTo(url(slug)));

	if (!brand.files.includes('mark.svg')) put(join(open, 'brand/mark.svg'), standIn(brand.colors));
	const { title, description, headline, intro, command, demo, chapters } = own;
	const has = (f) => brand.files.includes(f);
	const flat = chapters.flatMap((c) => c.items).filter((i) => !i.link).map((i) => ({ title: i.title, slug: i.slug ?? i.pages[0].slug }));
	put(
		join(generated, 'site.json'),
		JSON.stringify({ title, description, headline, intro, command, chapters, logo: has('logo-light.svg'), preview: has('preview.png'), demo: demo && { file: `brand/${brand.demo}`, poster: has('demo-poster.webp'), text: demo } }),
	);
	// What the start page shows of this project (host/update.sh collects these).
	put(join(open, 'card.json'), JSON.stringify({ title, description, path: `${base}/`, pages: flat.slice(0, 5) }));
	look(brand.colors, brand.font);
	return `${own.pages.size} pages${brand.missing.length ? `\nno brand file yet, a stand-in is used: ${brand.missing.join(', ')}` : ''}`;
}

const movedTo = (to) =>
	`<!doctype html><html lang="en"><meta charset="utf-8"><title>This page moved</title><meta name="robots" content="noindex"><link rel="canonical" href="${home}${to}"><script>location.replace(${JSON.stringify(to)} + location.hash)</script><noscript><meta http-equiv="refresh" content="0; url=${to}"></noscript><p>This page is now at <a href="${to}">${to}</a>.</p></html>\n`;

function list() {
	const lab = base !== '';
	put(join(out, 'index.md'), drawn('omega24 docs'));
	put(join(generated, 'site.json'), JSON.stringify({ title: 'omega24 docs', description: lab ? 'Docs for this network only.' : 'The docs of every omega24 project.', cards: config.cards, lab }));
	const colors = palette();
	put(join(open, 'brand/mark.svg'), standIn(colors));
	look(colors, readBrand('/nonexistent').font);
	return `${config.cards.length} projects`;
}

function look(colors, font) {
	put(join(generated, 'palette.css'), `${css(colors)}:root {\n\t--docs-headings: ${font.family};\n}\n`);
	put(join(generated, 'palette.json'), JSON.stringify(colors));
	put(join(generated, 'headings.css'), `@import '${font.import}';\n`);
}

// The mark of a project that has none yet: a book, from the icons of the site.
function standIn({ link: fill, 'on-link': on }) {
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><style>rect{fill:${fill.light}}path{fill:${on.light}}@media (prefers-color-scheme:dark){rect{fill:${fill.dark}}path{fill:${on.dark}}}</style><rect width="40" height="40" rx="3"/><path transform="translate(8 8)" d="M21.17 2.06A13.1 13.1 0 0 0 19 1.87a12.94 12.94 0 0 0-7 2.05 12.94 12.94 0 0 0-7-2 13.1 13.1 0 0 0-2.17.19 1 1 0 0 0-.83 1v12a1 1 0 0 0 1.17 1 10.9 10.9 0 0 1 8.25 1.91l.12.07h.11a.91.91 0 0 0 .7 0h.11l.12-.07A10.899 10.899 0 0 1 20.83 16 1 1 0 0 0 22 15V3a1 1 0 0 0-.83-.94ZM11 15.35a12.87 12.87 0 0 0-6-1.48H4v-10c.333-.02.667-.02 1 0a10.86 10.86 0 0 1 6 1.8v9.68Zm9-1.44h-1a12.87 12.87 0 0 0-6 1.48V5.67a10.86 10.86 0 0 1 6-1.8c.333-.02.667-.02 1 0v10.04Zm1.17 4.15a13.098 13.098 0 0 0-2.17-.19 12.94 12.94 0 0 0-7 2.05 12.94 12.94 0 0 0-7-2.05c-.727.003-1.453.066-2.17.19A1 1 0 0 0 2 19.21a1 1 0 0 0 1.17.79 10.9 10.9 0 0 1 8.25 1.91 1 1 0 0 0 1.16 0A10.9 10.9 0 0 1 20.83 20a1 1 0 0 0 1.17-.79 1 1 0 0 0-.83-1.15Z"/></svg>\n`;
}

function sync() {
	written.clear();
	const done = config.kind === 'list' ? list() : project();
	put(join(out, '404.md'), drawn('No page here', 'pagefind: false\n'));
	for (const folder of [out, open])
		for (const f of readdirSync(folder, { recursive: true })) {
			// public/media is a link to the clips, not ours to clean.
			if (folder === open && f.split('/')[0] === 'media') continue;
			const file = join(folder, f);
			if (!written.has(file) && !statSync(file).isDirectory()) rmSync(file);
		}
	console.log(done);
}

if (process.argv[1] === import.meta.filename) {
	const attempt = () => {
		try {
			sync();
		} catch (e) {
			console.error(`docs: ${e.message}`);
			return false;
		}
		return true;
	};
	const ok = attempt();
	if (process.argv[2] !== '--watch') process.exitCode = ok ? 0 : 1;
	else {
		let timer;
		watch(join(root, 'docs'), { recursive: true }, () => {
			clearTimeout(timer);
			timer = setTimeout(attempt, 200);
		});
	}
}
