import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path) => readFile(resolve(process.cwd(), path), 'utf8');

describe('demo and publishing contracts', () => {
	it('authors permanent Code-first tab hosts and stable example anchors on every full page', async () => {
		for (const name of ['index.html', 'esm.html', 'unpkg.html']) {
			const template = document.createElement('template');
			template.innerHTML = await read(`demo/${name}`);
			const page = template.content;
			expect(
				page.querySelector('#demo-tabs-controls button'),
				name,
			).not.toBeNull();
			expect(
				page.querySelector('#demo-tabs-status'),
				name,
			).not.toBeNull();
			const ids = [...page.querySelectorAll('[id]')].map(
				(node) => node.id,
			);
			expect(new Set(ids).size, name).toBe(ids.length);
			for (const pair of page.querySelectorAll('.code-demo-pair')) {
				expect(pair.closest('.demo-section').id, name).not.toBe('');
				const host = pair.querySelector(
					':scope > tabbed-interface[data-demo-tabs]',
				);
				expect(host, name).not.toBeNull();
				expect(host.getAttribute('presentation'), name).toBe('linear');
				for (const kind of ['code', 'live']) {
					expect(
						host.querySelector(
							`:scope > [data-demo-tab="${kind}"][hidden]`,
						),
						name,
					).not.toBeNull();
				}
				expect(
					host.querySelector(':scope > micro-lighter'),
					name,
				).not.toBeNull();
				expect(
					host.querySelector(':scope > .demo'),
					name,
				).not.toBeNull();
			}
		}
	});

	it('trims block-edge margins inside demo sections', async () => {
		const styles = await read('demo/demo-shell.css');
		expect(styles).toMatch(
			/\.demo-section(?:,\s*\.api-reference)?\s*\{[^}]*\bmargin-trim:\s*block;/,
		);
	});

	it('keeps every live demo form natively non-submitting without a script dependency', async () => {
		for (const name of ['index.html', 'esm.html', 'unpkg.html']) {
			const template = document.createElement('template');
			template.innerHTML = await read(`demo/${name}`);
			const forms = template.content.querySelectorAll('form');
			expect(forms.length, name).toBeGreaterThan(0);
			for (const form of forms) {
				expect(form.getAttribute('method'), name).toBe('dialog');
				expect(form.hasAttribute('action'), name).toBe(false);
				expect(form.closest('dialog'), name).toBeNull();
				expect(form.hasAttribute('novalidate'), name).toBe(false);
			}
		}
	});

	it('links demo README navigation to rendered documentation', async () => {
		for (const name of (await readdir('demo')).filter((name) =>
			name.endsWith('.html'),
		)) {
			const template = document.createElement('template');
			template.innerHTML = await read(`demo/${name}`);
			const links = [
				...template.content.querySelectorAll('a:not([download])'),
			].filter((link) => link.textContent.trim() === 'README');
			expect(links.length, name).toBeGreaterThan(0);
			for (const link of links) {
				expect(link.getAttribute('href'), name).toBe(
					'https://github.com/aarongustafson/form-required-if/blob/main/README.md',
				);
			}
		}
	});

	it('keeps the versioned demo, staging, tag-push, and publishing automation', async () => {
		const packageJson = JSON.parse(await read('package.json'));
		expect(packageJson.scripts.version).toBe(
			'node scripts/update-demo-versions.js && npm run examples:build -- --stage && git add examples/esm/registration.html',
		);
		expect(packageJson.scripts.postversion).toBe('git push --follow-tags');
		expect(await read('demo/esm.html')).toContain(
			`${packageJson.name}@${packageJson.version}/form-required-if.js`,
		);
		expect(await read('scripts/update-demo-versions.js')).toContain(
			'writeFileSync(registrationPath',
		);
		expect(await read('.github/workflows/publish.yml')).toContain(
			'npm publish',
		);
	});

	it('reuses existing help text without duplicate messages or label text', async () => {
		const { document } = window;
		for (const name of ['index.html', 'esm.html', 'unpkg.html']) {
			const template = document.createElement('template');
			template.innerHTML = await read(`demo/${name}`);
			expect(
				template.content.querySelector('.required-message'),
				name,
			).toBeNull();
			expect(
				template.content.querySelectorAll('.demo small').length,
				name,
			).toBe(name === 'index.html' ? 7 : 0);
			for (const host of template.content.querySelectorAll(
				'form-required-if',
			)) {
				const field = host.querySelector('input, select, textarea');
				const description = host.querySelector('small');
				if (description) {
					expect(description.id, name).not.toBe('');
					expect(field.getAttribute('aria-describedby'), name).toBe(
						description.id,
					);
					expect(description.closest('label'), name).toBeNull();
					const pair = host.closest('.code-demo-pair');
					const example = pair.querySelector('pre code').textContent;
					const snippet = document.createElement('template');
					snippet.innerHTML = example;
					const shownDescriptions = snippet.content.querySelectorAll(
						`small[id="${description.id}"]`,
					);
					expect(shownDescriptions.length, name).toBe(1);
					expect(
						shownDescriptions[0].textContent
							.trim()
							.replace(/\s+/g, ' '),
						name,
					).toBe(description.textContent.trim().replace(/\s+/g, ' '));
					expect(example, name).toContain(
						`aria-describedby="${description.id}"`,
					);
				} else {
					expect(field.hasAttribute('aria-describedby'), name).toBe(
						false,
					);
				}
			}
		}
	});
});
