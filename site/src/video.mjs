// The player of every clip, as HTML: native controls, and Player.astro puts the labelled play button on it.
const esc = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

export const video = ({ src, poster, label }) =>
	`<docs-video class="video not-content"><video controls playsinline preload="${poster ? 'none' : 'metadata'}" src="${esc(src)}"${poster ? ` poster="${esc(poster)}"` : ''} aria-label="${esc(label)}"></video></docs-video>`;
