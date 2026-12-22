import { test, expect } from '@playwright/test';
import { configureDemoTabs } from './tabs-fixture.js';

for (const id of [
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
]) {
	test(`${id}: copied markup keeps condition fields in the same native form`, async ({
		page,
	}) => {
		await configureDemoTabs(page);
		await page.route(
			'https://cdn.jsdelivr.net/npm/microlighter@2.2.0/dist/**',
			(route) => route.abort(),
		);
		await page.goto('/demo/index.html');
		const code = await page.locator(`#${id} pre code`).textContent();
		await page.route('**/copied-example.html', (route) =>
			route.fulfill({
				contentType: 'text/html',
				body: `<!doctype html><html lang="en"><title>Copied conditional fields</title><body>${code}<script type="module" src="/define.js"></script></body></html>`,
			}),
		);
		await page.goto('/copied-example.html');
		await expect
			.poll(() =>
				page.evaluate(() =>
					Boolean(customElements.get('form-required-if')),
				),
			)
			.toBe(true);
		const hosts = page.locator('form-required-if');
		for (const host of await hosts.all()) {
			const condition = (await host.getAttribute('conditions')).split(
				'||',
			)[0];
			const separator = condition.indexOf('=');
			const name = condition.slice(0, separator);
			const value = condition.slice(separator + 1);
			const form = host.locator('xpath=ancestor::form');
			await expect(form).toHaveAttribute('method', 'dialog');
			expect(
				await form
					.locator('[name]')
					.evaluateAll(
						(fields, match) =>
							fields.some((field) => field.name === match),
						name,
					),
			).toBe(true);
			await form.evaluate(
				(form, { name, value }) => {
					const fields = [...form.elements].filter(
						(field) => field.name === name,
					);
					const field =
						fields.find((field) => field.value === value) ??
						fields[0];
					if (field.type === 'checkbox' || field.type === 'radio')
						field.checked = true;
					else
						field.value =
							value === '*' ? 'copied@example.com' : value;
					field.dispatchEvent(new Event('input', { bubbles: true }));
				},
				{ name, value },
			);
			const field = host.locator('input,select,textarea').first();
			await expect(field).toHaveAttribute('required', '');
			await expect(field).toHaveAttribute('aria-required', 'true');
			expect(await field.getAttribute('name')).toBeTruthy();
			expect(
				(await field.getAttribute('aria-label')) ||
					(await field.evaluate((input) =>
						[...input.labels]
							.map((label) => label.textContent.trim())
							.join(' '),
					)),
			).toBeTruthy();
			await form.evaluate((form) => form.reset());
			await expect(field).not.toHaveAttribute('required');
		}
	});
}
