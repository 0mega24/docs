// The code colors, from the palette of the site (src/generated/palette.json, written by sync.mjs): link for keywords,
// accent for strings, muted for comments. They are values here: Expressive Code resolves them, so CSS variables do not work.
import { readFileSync } from 'node:fs';
import { ExpressiveCodeTheme } from '@astrojs/starlight/expressive-code';

const palette = JSON.parse(readFileSync(new URL('./generated/palette.json', import.meta.url), 'utf8'));

const theme = (type) => {
	const c = Object.fromEntries(Object.entries(palette).map(([name, modes]) => [name, modes[type]]));
	return new ExpressiveCodeTheme({
		name: `docs-${type}`,
		type,
		colors: {
			'editor.background': c.tint,
			'editor.foreground': c.text,
			'terminal.background': c.tint,
			'titleBar.activeBackground': c.tint,
			'titleBar.activeForeground': c.muted,
			'titleBar.border': c.tint,
			'editorGroupHeader.tabsBackground': c.tint,
			'editorGroupHeader.tabsBorder': c.tint,
			'tab.activeBackground': c.tint,
			'tab.activeForeground': c.muted,
			'tab.activeBorder': c.tint,
			'tab.activeBorderTop': c.tint,
		},
		tokenColors: [
			{ scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: c.muted } },
			{ scope: ['keyword', 'storage', 'keyword.operator.word', 'entity.name.function', 'support.function', 'meta.function-call'], settings: { foreground: c.link } },
			{ scope: ['string', 'markup.inline.raw'], settings: { foreground: c.accent } },
		],
	});
};

export const codeThemes = [theme('dark'), theme('light')];
