import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('publishes the complete ordered walkthrough with isolated native form ownership', () => {
	const catalog = JSON.parse(readFileSync('examples/catalog.json', 'utf8'));
	expect(catalog.examples.map(({ id }) => id)).toEqual([
		'field-required-if-another-field-has-any-value',
		'multiple-conditions-or',
		'exact-value-match',
		'radio-other-pattern',
		'checkbox-other-pattern',
		'html-indicator',
		'indicator-positioning',
		'sibling-label-input',
		'label-with-nested-elements',
		'label-wrapping-input',
		'chained-dependencies',
		'contact-form-with-conditional-fields',
		'manual-class-registration',
		'guarded-automatic-registration',
	]);
	expect(
		catalog.examples.filter(({ storybook }) => storybook !== false),
	).toHaveLength(12);
	for (const example of catalog.examples) {
		const live = document.createElement('template');
		live.innerHTML = example.html;
		const shown = document.createElement('template');
		shown.innerHTML = example.sources
			.filter(({ language }) => language === 'html')
			.map(({ code }) => code)
			.join('\n');
		for (const root of [live.content, shown.content]) {
			for (const host of root.querySelectorAll('form-required-if')) {
				const form = host.closest('form');
				expect(form, example.id).not.toBeNull();
				expect(form.getAttribute('method'), example.id).toBe('dialog');
				for (const condition of host
					.getAttribute('conditions')
					.split('||')) {
					const name = condition.slice(0, condition.indexOf('='));
					expect(
						[...form.querySelectorAll('[name]')].some(
							(field) => field.getAttribute('name') === name,
						),
						`${example.id}: ${name}`,
					).toBe(true);
				}
			}
		}
		expect(example.behavior).toBeNull();
	}
	for (const id of [
		'manual-class-registration',
		'guarded-automatic-registration',
	])
		expect(
			catalog.examples.find((example) => example.id === id).storybook,
		).toBe(false);
	const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
	expect(pkg.exports['./examples/catalog.json']).toBe(
		'./examples/catalog.json',
	);
	expect(pkg.files).toContain('examples/catalog.json');
});
