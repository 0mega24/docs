// @ts-check
// The one Starlight setup for every docs site. What differs per project comes from config.mjs and src/generated.
import { readFileSync } from 'node:fs';
import { satteri } from '@astrojs/markdown-satteri';
import starlight from '@astrojs/starlight';
import { defineConfig, passthroughImageService } from 'astro/config';
import starlightLinksValidator from 'starlight-links-validator';
import { base, config, home, staging } from './config.mjs';
import { codeThemes } from './src/code-themes.mjs';
import { shortTables } from './src/plugins/short-tables.mjs';
import { swatches } from './src/plugins/swatches.mjs';

const site = JSON.parse(readFileSync(new URL('./src/generated/site.json', import.meta.url), 'utf8'));
const own = (name) => `./src/components/${name}.astro`;
const meta = (attrs) => ({ tag: /** @type {const} */ ('meta'), attrs });

const entry = ({ title, slug, link, pages }) =>
	pages ? { label: title, collapsed: true, items: pages.map(entry) } : link ? { label: title, link } : { label: title, slug };

export default defineConfig({
	site: home,
	base: base || '/',
	trailingSlash: 'always',
	// No typographic quotes or dashes: "--" stays as written, and heading ids are the ones GitHub makes.
	markdown: { processor: satteri({ hastPlugins: [shortTables, swatches], features: { smartPunctuation: false } }) },
	// sharp cannot be fetched in the Nix build.
	image: { service: passthroughImageService() },
	integrations: [
		starlight({
			title: site.title,
			description: site.description,
			favicon: '/brand/mark.svg',
			head: [
				meta({ name: 'theme-color', content: '#f3f6f9', media: '(prefers-color-scheme: light)' }),
				meta({ name: 'theme-color', content: '#1c242d', media: '(prefers-color-scheme: dark)' }),
				...(site.preview ? [meta({ property: 'og:image', content: `${home}${base}/brand/preview.png` }), meta({ property: 'og:image:width', content: '1280' }), meta({ property: 'og:image:height', content: '640' })] : []),
				...(staging ? [meta({ name: 'robots', content: 'noindex, nofollow' })] : []),
			],
			lastUpdated: false,
			pagination: true,
			tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 2 },
			components: Object.fromEntries(['Banner', 'Footer', 'Header', 'Hero', 'MobileMenuFooter', 'MobileMenuToggle', 'PageSidebar', 'PageTitle', 'ThemeSelect'].map((name) => [name, own(name)])),
			customCss: ['./src/generated/palette.css', './src/generated/headings.css', './src/styles/fonts.css', './src/styles/theme.css'],
			expressiveCode: {
				themes: codeThemes,
				// A block with title="file" keeps its frame.
				defaultProps: { wrap: true, preserveIndent: true, overridesByLang: { 'sh,bash,zsh,shell,console,shellsession,ansi,powershell,ps1,fish': { frame: 'none' } } },
				styleOverrides: { borderRadius: '4px', borderWidth: '0', codeFontSize: '1rem', codePaddingBlock: '0.875rem', codePaddingInline: '1.125rem', frames: { frameBoxShadowCssValue: 'none' } },
			},
			// The start page searches every project.
			pagefind: config.kind === 'list' ? { mergeIndex: site.cards.map(({ path }) => ({ bundlePath: `${path}pagefind/` })) } : true,
			// An unknown page or heading fails the build.
			plugins: [starlightLinksValidator({ errorOnRelativeLinks: false })],
			sidebar: (site.chapters ?? []).map(({ title, items }) => ({ label: title, items: items.map(entry) })),
		}),
	],
});
