// Reads docs/site.json: the name of the project, the text of its first page, and its chapters. An unknown or missing
// field fails the build, with the place. docs/site-json.md is the manual.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, posix } from 'node:path';

const FIELDS = { title: true, description: true, headline: false, intro: false, command: false, demo: false, moved: false, chapters: true };
const fail = (text) => {
	throw new Error(`docs/site.json: ${text}`);
};
const isText = (v) => typeof v === 'string' && v.trim() !== '';

export const slugOf = (file) => file.replace(/\.md$/, '').toLowerCase().replace(/(^|\/)(index|readme)$/, '');

export function titleOf(from, text) {
	const title = text.match(/^---\n[\s\S]*?^title: *(["']?)(.+?)\1 *$[\s\S]*?^---$/m)?.[2] ?? text.match(/^# (.+)$/m)?.[1];
	if (!title) throw new Error(`${from}: no "# title" line`);
	return title.replaceAll('`', '').trim();
}

// { "docs/*": "*", "old": "new" } -> [[old address, slug]]. A star stands for the address of each page.
function movedPages(own, slugs) {
	if (typeof own !== 'object' || Array.isArray(own)) fail('"moved" is { "old/address": "page" }');
	const moved = [];
	for (const [old, to] of Object.entries(own)) {
		if (!/^[a-z0-9/_*-]+$/i.test(old) || !isText(to) || old.split('*').length !== to.split('*').length || old.split('*').length > 2) fail(`"moved": "${old}" and "${to}" must be addresses in this site, each with one * or none`);
		const [before, after] = to.split('*');
		const found = slugs.filter((slug) => (after === undefined ? slug === to : slug.startsWith(before) && slug.endsWith(after)));
		if (!found.length) fail(`"moved": there is no page "${to}"`);
		for (const slug of found) {
			const from = old.replace('*', slug.slice(before.length, slug.length - (after ?? '').length));
			if (slugs.includes(from)) fail(`"moved": there is a page at "${from}"`);
			moved.push([from, slug]);
		}
	}
	return moved;
}

// chapters -> [{ title, items: [{ title, about, slug } | { title, about, pages: [{ title, slug }] } | { title, about, link }] }], and
// pages: the source file of each page, from the root of the repo -> its slug.
export function readProject(root) {
	const file = join(root, 'docs/site.json');
	if (!existsSync(file)) throw new Error('docs/site.json is missing: it names the project and its pages');
	let own;
	try {
		own = JSON.parse(readFileSync(file, 'utf8'));
	} catch (e) {
		fail(e.message);
	}
	for (const key of Object.keys(own)) if (!(key in FIELDS) && key !== '$schema') fail(`no field "${key}"; the fields are ${Object.keys(FIELDS).join(', ')}`);
	for (const [key, needed] of Object.entries(FIELDS)) {
		if (own[key] === undefined ? needed : !['chapters', 'moved'].includes(key) && !isText(own[key])) fail(`"${key}" must be a text`);
	}
	if (!Array.isArray(own.chapters) || !own.chapters.length) fail('"chapters" must be a list of { title, pages }');

	const all = readdirSync(join(root, 'docs'), { recursive: true }).filter((f) => f.endsWith('.md')).sort();
	const bySlug = new Map(all.map((f) => [slugOf(f), posix.join('docs', f)]));
	const pages = new Map();
	// A folder adds the pages that no entry names by itself.
	const named = new Set(own.chapters.flatMap((c) => c?.pages ?? []).map((e) => (typeof e === 'string' ? e : e?.page)).filter((p) => isText(p) && !p.endsWith('/')).map(slugOf));
	const add = (source, slug) => {
		if (!/^[a-z0-9/_-]+$/.test(slug)) fail(`the page "${source}": a page name has only letters, digits, - and _`);
		if (slug === 'media' || slug.startsWith('media/')) fail(`the page "${source}": "media" is the folder of the clips`);
		if ([...pages.values()].includes(slug)) fail(`two entries lead to the page "${slug}"`);
		pages.set(source, slug);
		return { title: titleOf(source, readFileSync(join(root, source), 'utf8')), slug };
	};

	const chapters = own.chapters.map((chapter) => {
		if (!isText(chapter?.title) || !Array.isArray(chapter.pages)) fail('each chapter is { "title": "...", "pages": [...] }');
		const items = chapter.pages.map((entry) => {
			const { page, link, title, about, ...rest } = typeof entry === 'string' ? { page: entry } : (entry ?? {});
			const where = `chapter "${chapter.title}"`;
			if (Object.keys(rest).length) fail(`${where}: no field "${Object.keys(rest)[0]}"; a page has page or link, title, about`);
			if (link) {
				if (!isText(title) || !/^https:\/\//.test(link)) fail(`${where}: a link needs a title and an https address`);
				return { title, about, link };
			}
			if (!isText(page)) fail(`${where}: an entry has no "page"`);
			// "../CHANGELOG.md": a file of the repo outside docs/.
			if (page.startsWith('../')) {
				const source = posix.join('docs', page);
				if (source.startsWith('..') || !source.endsWith('.md') || !existsSync(join(root, source))) fail(`${where}: "${page}" is no .md file of this repo`);
				const made = add(source, posix.basename(source, '.md').toLowerCase());
				return { ...made, title: title ?? made.title, about };
			}
			if (page.endsWith('/')) {
				if (!isText(title)) fail(`${where}: the folder "${page}" needs a title`);
				const inside = [...bySlug].filter(([slug]) => `${slug}/`.startsWith(page.toLowerCase()) && !named.has(slug));
				if (!inside.length) fail(`${where}: no pages in docs/${page}`);
				return { title, about, pages: inside.map(([slug, source]) => add(source, slug)) };
			}
			const slug = slugOf(page);
			if (!slug || !bySlug.has(slug)) fail(`${where}: there is no page docs/${page}.md`);
			const made = add(bySlug.get(slug), slug);
			return { ...made, title: title ?? made.title, about };
		});
		return { title: chapter.title, items };
	});
	// docs/index.md is no chapter page: its text goes below the first page.
	if (bySlug.get('') === 'docs/index.md') pages.set('docs/index.md', '');
	const moved = movedPages(own.moved ?? {}, [...pages.values()]);
	const { title, description, headline = description.replace(/\.$/, ''), intro, command, demo } = own;
	return { title, description, headline, intro, command, demo, moved, chapters, pages };
}
