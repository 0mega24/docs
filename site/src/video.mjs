// The player of every clip, as HTML: native controls, and Player.astro puts the labelled play button on it.
const esc = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

// `small`: a copy in AV1.
export const video = ({ src, small, poster, label }) =>
	`<docs-video class="video not-content"><video controls playsinline preload="${poster ? 'none' : 'metadata'}"${small ? '' : ` src="${esc(src)}"`}${poster ? ` poster="${esc(poster)}"` : ''} aria-label="${esc(label)}">${small ? `<source src="${esc(small)}" type="video/mp4; codecs=&quot;av01.0.08M.10&quot;"><source src="${esc(src)}" type="video/mp4">` : ''}</video></docs-video>`;
