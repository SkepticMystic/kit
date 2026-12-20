import { expect, test } from 'vitest';
import path from 'node:path';
import { find_page_options_in_component, has_children } from './utils.js';

/**
 * Whether the warning preprocessor warns about a page option in this `<script>` content
 * @param {string} content
 * @param {string} filename
 */
function should_warn_for_content(content, filename) {
	const basename = path.basename(filename);
	if (basename.startsWith('+page.') || basename.startsWith('+layout.')) {
		return find_page_options_in_component(`<script>${content}</script>`).length > 0;
	}
	return false;
}

test.each([
	[
		'single-line comment with export const trailingSlash',
		'// export const trailingSlash = "always"',
		'+page.svelte',
		false
	],
	[
		'multi-line comment with export const trailingSlash',
		'/* export const trailingSlash = "always" */',
		'+page.svelte',
		false
	],
	[
		'HTML comment with export const trailingSlash',
		'<!-- export const trailingSlash = "always" -->',
		'+page.svelte',
		false
	],
	[
		'single-line comment with export const ssr',
		'// export const ssr = false',
		'+page.svelte',
		false
	],
	[
		'valid export const trailingSlash',
		'export const trailingSlash = "always"',
		'+page.svelte',
		true
	],
	['valid export const ssr', 'export const ssr = false', '+page.svelte', true],
	[
		'valid export const with spacing',
		'export const   trailingSlash   =   "always"',
		'+page.svelte',
		true
	],
	[
		'valid export on non-page file should not warn',
		'export const trailingSlash = "always"',
		'regular.svelte',
		false
	],
	[
		'comment followed by valid export',
		'// This is a comment\nexport const trailingSlash = "always"',
		'+page.svelte',
		true // Should still warn for the valid export
	],
	[
		'valid export with trailing comment',
		'export const trailingSlash = "always" // with comment after',
		'+page.svelte',
		true
	],
	[
		'comment with */ inside - not actually nested',
		'/* comment with */ inside */ export const trailingSlash = "always"',
		'+page.svelte',
		true // This should warn because the export is not in a comment
	],
	[
		'multiple line comment spanning lines',
		'/*\n * multi-line comment\n * export const trailingSlash = "always"\n */',
		'+page.svelte',
		false
	],
	[
		'multiple single-line comments',
		'// first comment\n// export const trailingSlash = "always"\n// third comment',
		'+page.svelte',
		false
	],
	[
		'HTML comment spanning multiple lines',
		'<!--\n  export const trailingSlash = "always"\n-->',
		'+page.svelte',
		false
	],
	[
		'edge case: comment delimiters in strings',
		'"/*"; export const trailingSlash = "always"; "*/"',
		'+page.svelte',
		true // Should warn because the export is not actually in a comment
	],
	[
		'escaped quotes in strings',
		'"comment with \\"/*\\" inside"; export const trailingSlash = "always"',
		'+page.svelte',
		true
	],
	[
		'single quotes with comment delimiters',
		"'/*'; export const trailingSlash = 'always'; '*/'",
		'+page.svelte',
		true
	],
	[
		'template literal with comment delimiters',
		'`/*`; export const trailingSlash = "always"; `*/`',
		'+page.svelte',
		true
	],
	[
		'real comment after string with comment delimiter',
		'"fake /*"; /* real comment with export const trailingSlash = "always" */',
		'+page.svelte',
		false
	],
	[
		'nested comment-like structures in strings',
		'"/* /* nested */ */"; export const trailingSlash = "always"',
		'+page.svelte',
		true
	],
	['page option match inside string', '"export const trailingSlash = true"', '+page.svelte', false],
	[
		'page option match inside template literal',
		'`${42}export const trailingSlash = true`',
		'+page.svelte',
		false
	]
])('warning behavior: %s', (_description, content, filename, should_warn) => {
	const result = should_warn_for_content(content, filename);
	expect(result).toBe(should_warn);
});

test.each([
	['no script', '<p>export const ssr = false;</p>', []],
	['instance script', '<script>\n\texport const ssr = false;\n</script>', ['export const ssr']],
	[
		'module and instance script, in order',
		'<script module>export const prerender = true;</script>\n<script lang="ts">export const csr = false;</script>',
		['export const prerender', 'export const csr']
	],
	[
		'script attributes',
		'<script context="module" lang=\'ts\' data-x=y>export const trailingSlash = "always";</script>',
		['export const trailingSlash']
	],
	['script inside an HTML comment', '<!-- <script>export const ssr = false;</script> -->', []],
	[
		'script inside a style block',
		'<style>/* <script>export const ssr = false;</script> */</style>',
		[]
	],
	['self-closing script', '<script src="x.js" />export const ssr = false;', []],
	['empty script', '<script></script><p>export const ssr = false;</p>', []],
	[
		'closing tag with whitespace',
		'<script>export const ssr = false;</script >',
		['export const ssr']
	],
	['option in a script comment', '<script>// export const ssr = false;</script>', []]
])('page options in component: %s', (_description, content, expected) => {
	expect(find_page_options_in_component(content)).toEqual(expected);
});

test.each([
	['layout with @render children()', '{@render children()}', true],
	['layout with slot', '<slot />', true],
	['layout with named slot', '<slot name="default" />', true],
	[
		'layout forwarding children as shorthand prop',
		'<script>\n\tlet { children } = $props();\n</script>\n<Layout {children} />',
		true
	],
	[
		'layout forwarding children as explicit prop',
		'<script>\n\tlet { children } = $props();\n</script>\n<Layout children={children} />',
		true
	],
	[
		'layout with no children handling',
		'<script>\n\tlet { data } = $props();\n</script>\n<div>{data}</div>',
		false
	],
	['empty layout', '', false]
])('layout children detection: %s', (_description, content, expected) => {
	expect(has_children(content, true)).toBe(expected);
});
