// The colors of a site. The neutrals are the same everywhere and share one hue. A project chooses two colors, link and
// accent, each for light and dark (docs/brand/brand.json). Fails when one is hard to read.
const NEUTRAL = {
	page: { light: '#f3f6f9', dark: '#1c242d' },
	tint: { light: '#e4eaf0', dark: '#29333e' }, // code, the search field, table heads
	line: { light: '#c9d3dc', dark: '#3d4a58' },
	text: { light: '#1a2530', dark: '#e3eaf1' },
	muted: { light: '#4f5f6f', dark: '#a9b7c5' },
};
const DEFAULT = {
	link: { light: '#3a5f80', dark: '#93bbdf' }, // links, the main button; keywords in code
	accent: { light: '#a9471f', dark: '#f0a07c' }, // the current page, notes, play buttons; strings in code
};
const MODES = ['light', 'dark'];

// WCAG 2 contrast of two #rrggbb colors.
export function contrast(a, b) {
	const lum = (hex) => {
		const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
		return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
	};
	const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

export function palette(own = {}) {
	const colors = structuredClone({ ...NEUTRAL, ...DEFAULT });
	const problems = [];
	for (const name of Object.keys(DEFAULT)) {
		if (own[name] === undefined) continue;
		for (const mode of MODES) {
			const value = own[name]?.[mode];
			if (!/^#[0-9a-f]{6}$/i.test(value)) problems.push(`${name}.${mode} is not a color like "#3a5f80"`);
			else colors[name][mode] = value;
		}
	}
	for (const name of Object.keys(DEFAULT)) {
		// The text on a button of this color: white or the darkest ink, what reads best.
		const on = (colors[`on-${name}`] = {});
		for (const mode of MODES) {
			const fill = colors[name][mode];
			on[mode] = contrast('#ffffff', fill) >= contrast('#16202a', fill) ? '#ffffff' : '#16202a';
			for (const [fg, bg, where] of [[fill, colors.page[mode], 'the page'], [fill, colors.tint[mode], 'code blocks'], [on[mode], fill, 'its button text']]) {
				const ratio = contrast(fg, bg);
				if (ratio < 4.5) problems.push(`${name}.${mode} (${fill}) has a contrast of ${ratio.toFixed(2)} with ${where}, it needs 4.5`);
			}
		}
	}
	// The ground of the first page, the same in both modes. White reads on it: it has 4.5 with the light page already.
	colors.cover = { light: colors.link.light, dark: colors.link.light };
	colors['on-cover'] = { light: '#ffffff', dark: '#ffffff' };
	if (problems.length) throw new Error(`docs/brand/brand.json: ${problems.join('; ')}`);
	return colors;
}

export function css(colors) {
	const vars = (mode) => Object.entries(colors).map(([name, modes]) => `\t--docs-${name}: ${modes[mode]};`).join('\n');
	return `:root,\n:root[data-theme='light'] {\n${vars('light')}\n}\n:root[data-theme='dark'] {\n${vars('dark')}\n}\n`;
}
