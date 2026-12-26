// A Sätteri hast plugin: inline code that is a hex color gets a small sample of it (theme.css).
const COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

export const swatches = {
	name: 'swatches',
	element: [
		{
			filter: ['code'],
			visit(node, ctx) {
				const text = ctx.textContent(node);
				if (COLOR.test(text) && ctx.parent(node)?.tagName !== 'pre') ctx.setProperty(node, 'style', `--swatch: ${text}`);
			},
		},
	],
};
