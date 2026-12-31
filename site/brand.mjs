// The brand of a project: the files of docs/brand/. Each has one fixed name, so no project says where its logo is.
// A missing file has a stand-in, a wrong one fails the build. docs/brand.md explains each file.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { palette } from './palette.mjs';

// name -> [width / height, or null for any, or the widest and the least wide; what it is]
const PICTURES = {
	'logo-light.svg': [null, 'the name, in the header'],
	'logo-dark.svg': [null, 'the name, in the header, dark'],
	'mark.svg': [1, 'the square mark: browser tab and start page'],
	'banner-light.svg': [[4, 3], 'the banner of the README'],
	'banner-dark.svg': [[4, 3], 'the banner of the README, dark'],
	'preview.png': [2, 'the picture of a shared link, 1280 x 640, also for GitHub'],
};
const DEMO = /^demo\.(mp4|webm|gif|webp|avif|png|jpg|svg)$/;
// The heading fonts that a project can name. The packages are in package.json, each with an open licence.
const FONTS = {
	'Crimson Pro': ['@fontsource-variable/crimson-pro', "'Crimson Pro Variable', Georgia, serif"],
	Geist: ['@fontsource-variable/geist', "'Geist Variable', system-ui, sans-serif"],
	'JetBrains Mono': ['@fontsource-variable/jetbrains-mono', "'JetBrains Mono Variable', ui-monospace, monospace"],
	Outfit: ['@fontsource-variable/outfit', "'Outfit Variable', system-ui, sans-serif"],
	'Departure Mono': ['@fontsource/departure-mono', "'Departure Mono', ui-monospace, monospace"],
};

function ratio(file) {
	const data = readFileSync(file);
	if (file.endsWith('.png')) {
		if (data.toString('latin1', 1, 4) !== 'PNG') return NaN;
		return data.readUInt32BE(16) / data.readUInt32BE(20);
	}
	const box = data.toString().match(/<svg[^>]*\sviewBox="([^"]+)"/)?.[1].trim().split(/[\s,]+/).map(Number);
	return box ? box[2] / box[3] : NaN;
}

export function readBrand(root) {
	const folder = join(root, 'docs/brand');
	// Other files, such as the backup of an editor or the source of a drawing, are not ours to judge.
	const files = existsSync(folder) ? readdirSync(folder).filter((f) => /^[^.].*\.(json|svg|png|jpe?g|webp|avif|gif|mp4|webm)$/i.test(f)) : [];
	const own = files.includes('brand.json') ? JSON.parse(readFileSync(join(folder, 'brand.json'), 'utf8')) : {};
	const known = ['link', 'accent', 'headings'];
	for (const key of Object.keys(own)) if (!known.includes(key)) throw new Error(`docs/brand/brand.json: no setting "${key}"; the settings are ${known.join(', ')}`);
	const headings = own.headings ?? 'Crimson Pro';
	if (!FONTS[headings]) throw new Error(`docs/brand/brand.json: no font "${headings}"; the fonts are ${Object.keys(FONTS).join(', ')}`);

	for (const name of files) {
		if (!PICTURES[name] && !DEMO.test(name) && name !== 'brand.json' && name !== 'demo-poster.webp')
			throw new Error(`docs/brand/${name}: no such brand file; the names are ${Object.keys(PICTURES).join(', ')}, demo.mp4 (or another type), demo-poster.webp, brand.json`);
		const want = PICTURES[name]?.[0];
		if (PICTURES[name] && Number.isNaN(ratio(join(folder, name)))) throw new Error(`docs/brand/${name}: ${name.endsWith('.png') ? 'not a PNG' : 'the <svg> has no viewBox'}`);
		const [most, least] = [want].flat().length === 2 ? want : [want, want];
		const shape = want && ratio(join(folder, name));
		if (want && (shape > most * 1.01 || shape < least * 0.99))
			throw new Error(`docs/brand/${name}: the shape is ${shape.toFixed(2)} wide to 1 high, it must be ${most === least ? '' : `${least.toFixed(2)} to `}${most.toFixed(2)} to 1`);
	}
	const demos = files.filter((f) => DEMO.test(f));
	if (demos.length > 1) throw new Error(`docs/brand/: only one demo, not ${demos.join(' and ')}`);
	if (files.includes('logo-light.svg') !== files.includes('logo-dark.svg')) throw new Error('docs/brand/: logo-light.svg and logo-dark.svg come together');

	return {
		folder,
		files,
		demo: demos[0],
		colors: palette(own),
		font: { import: FONTS[headings][0], family: FONTS[headings][1] },
		missing: Object.entries(PICTURES).filter(([name]) => !files.includes(name)).map(([name, [, what]]) => `${name} (${what})`),
	};
}
