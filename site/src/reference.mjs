// Ties demos to the reference. A page says what its demo shows, below the clip, as a line of plain links:
//   Shows: [`blur.enabled`](../settings.md#blur), [`node --swap`](../ipc.md#node)
// The site makes a list of it, with the text that the table of the reference has for each name, and each row of the table
// gets a link back to the pages that show it.
import { posix } from 'node:path';

const LINE = /(?<=^|\n\n)Shows: (\[`[^`\n]+`\]\([^)\s]+\)(?:,\s+\[`[^`\n]+`\]\([^)\s]+\))*)(?=\n\n|\n?$)/g;
const ITEM = /\[`([^`\n]+)`\]\(([^)\s]+)\)/g;
const HEADING = /^#{2,6} +(.+?)[ #]*$/;
// Heading ids as GitHub makes them.
const slug = (text) =>
	text
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.toLowerCase()
		.replace(/[^\p{L}\p{M}\p{N}_\- ]/gu, '')
		.replaceAll(' ', '-');
const cells = (row) => row.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim());
const codes = (cell = '') => [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
// What the first cell of a row names: its code, or the whole cell when it has none (a key such as Super+Enter).
const namesOf = (row) => (codes(row[0]).length ? codes(row[0]) : [row[0]].filter(Boolean));
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
// The first sentence, without links: the row has the rest.
const short = (text) =>
	escape(text.replace(/^(.+?)[.;]\s+(?=[A-Z`]).*$/s, '$1.').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replaceAll('\\|', '|')).replace(/`([^`]+)`/g, '<code>$1</code>');

// Calls visit(line, the ids of the headings it stands below, whether it is code) for each line.
function walk(text, visit) {
	const seen = new Map();
	let above = [];
	let fence = '';
	for (const line of text.split('\n')) {
		const mark = line.match(/^ *(`{3,}|~{3,})/)?.[1];
		if (fence ? mark === fence && line.trim() === mark : mark) {
			fence = fence ? '' : mark;
			continue;
		}
		const heading = !fence && line.match(HEADING);
		if (heading) {
			const base = slug(heading[1]);
			const n = seen.get(base) ?? 0;
			seen.set(base, n + 1);
			const level = line.indexOf(' ');
			above = [...above.filter((h) => h.level < level), { level, id: n ? `${base}-${n}` : base }];
		} else if (line.trim()) visit(line, above.map((h) => h.id), Boolean(fence));
	}
}

// -> { items: file -> [{ name, href, file, hash, id, text }], rows: file -> [{ name, hash, id, pages }] }
export function showsOf(texts, pages, outsideCode) {
	const items = new Map();
	const rows = new Map();
	for (const [from, text] of texts)
		outsideCode(text.replaceAll('\r\n', '\n'), (part) => {
			for (const [, list] of part.matchAll(LINE))
				for (const [, name, href] of list.matchAll(ITEM)) {
					const [path, hash = ''] = href.split('#');
					const file = path ? posix.normalize(posix.join(posix.dirname(from), path)) : from;
					if (!pages.has(file)) throw new Error(`${from}: Shows: \`${name}\` must link to a page of this site, not to ${href}`);
					const key = `${hash}|${name}`;
					if (!rows.has(file)) rows.set(file, new Map());
					const row = rows.get(file).get(key) ?? { name, hash, pages: new Set() };
					row.pages.add(from);
					rows.get(file).set(key, row);
					items.set(`${file}#${key}`, { name, file, hash });
				}
			return part;
		});
	// What the reference says about each name: its row in a table, else a line of code "NAME  # what it does", else the first
	// line of a section with this name.
	for (const [file, wanted] of rows)
		walk(texts.get(file).replaceAll('\r\n', '\n'), (line, above, code) => {
			const row = !code && line.startsWith('|') && cells(line);
			const names = row ? namesOf(row) : [];
			const [, usage, what] = (code && line.match(/^(\S.*?)\s+# +(.+)$/)) || [];
			const inText = !code && !/^[#|[!<>-]/.test(line);
			for (const [key, w] of wanted) {
				if (w.id || (w.hash && !above.includes(w.hash))) continue;
				const item = items.get(`${file}#${key}`);
				if (names.some((n) => n === w.name || n.toLowerCase() === w.name || w.name.endsWith(` ${n}`))) {
					w.id = `row-${[w.hash, slug(names[0].replaceAll('.', '-'))].filter(Boolean).join('-')}`;
					w.line = line;
					item.id = w.id;
					item.text = row.length > 1 ? short(row.at(-1)) : '';
				} else if (usage && (usage === w.name || usage.endsWith(` ${w.name}`))) item.text ??= short(what);
				else if (inText && above.at(-1) === w.hash && slug(w.name) === w.hash) item.text ??= short(line);
			}
		});
	return { items, rows, texts, pages };
}

const titleOf = (text) => text.match(/^# (.+)$/m)?.[1].replaceAll('`', '').trim() ?? text.match(/^title: *["']?(.+?)["']?$/m)?.[1];

// The rows that a demo shows: an id to link to, and links to the demos.
export function rowsWithLinks(from, text, { rows, texts, pages }, url) {
	const own = [...(rows.get(from)?.values() ?? [])].filter((r) => r.id);
	if (!own.length) return text;
	return text.replace(/^\|.*$/gm, (line) => {
		const first = namesOf(cells(line));
		const here = own.filter((r) => namesOf(cells(r.line)).join() === first.join() && first.length && sameStart(r.line, line));
		if (!here.length) return line;
		const ids = [...new Set(here.map((r) => r.id))].map((id) => `<span id="${id}"></span>`).join('');
		const links = [...new Set(here.flatMap((r) => [...r.pages]))].filter((p) => p !== from).map((p) => `[${titleOf(texts.get(p))}](${url(pages.get(p))})`);
		return `| ${ids}${line.slice(1).trimStart().replace(/\s*\|\s*$/, '').replace(/([\w)`])$/, links.length ? '$1.' : '$1')}${links.length ? ` Shown in ${links.join(', ')}.` : ''} |`;
	});
}
// The links of a row are rewritten by now: its cells up to the first link tell which one it is.
const sameStart = (a, b) => a.split('](')[0] === b.split('](')[0];

export function showsToHtml(text, { items, pages }, url) {
	return text.replace(LINE, (_, list) => {
		// A name that this page itself explains, in view next to the demo, needs no link.
		const listed = [...list.matchAll(ITEM)].filter(([, , href]) => !href.startsWith('#'));
		if (!listed.length) return '';
		const found = listed.map(([, name, href]) => {
			const [address, hash = ''] = href.split('#');
			const item = [...items.values()].find((i) => i.name === name && i.hash === hash && url(pages.get(i.file)) === address);
			return `<dt><a href="${address}${item?.id ? `#${item.id}` : hash && `#${hash}`}"><code>${escape(name)}</code></a></dt><dd>${item?.text ?? ''}</dd>`;
		});
		const names = listed.map((m) => escape(m[1])).join(', ');
		const all = `<dl>${found.join('')}</dl>`;
		// A long list stays closed, with its names in sight.
		return found.length > 6 ? `<details class="in-demo"><summary>In this demo<span>${names}</span></summary>${all}</details>` : `<div class="in-demo"><p>In this demo</p>${all}</div>`;
	});
}
