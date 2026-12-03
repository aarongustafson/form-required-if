import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { fireEvent, waitFor } from '@testing-library/dom';
import { FormRequiredIfElement } from '../form-required-if.js';

let fixture;
afterEach(() => fixture?.remove());

const setup = async (value = '') => {
	fixture = document.createElement('div');
	fixture.innerHTML = `
		<form>
			<input name="trigger" value="${value}">
			<form-required-if conditions="trigger=yes" indicator="*">
				<label for="api-details">Details</label>
				<input id="api-details" name="details">
			</form-required-if>
		</form>
	`;
	const host = fixture.querySelector('form-required-if');
	const events = [];
	host.addEventListener('form-required-if:change', (event) => {
		events.push(event);
		expect(host.querySelector('input').required).toBe(
			event.detail.isRequired,
		);
		expect(host.querySelector('label span').hidden).toBe(
			!event.detail.isRequired,
		);
		expect(host.querySelector('input').getAttribute('aria-required')).toBe(
			event.detail.isRequired ? 'true' : null,
		);
	});
	document.body.appendChild(fixture);
	await waitFor(() =>
		expect(host.querySelector('label span')).not.toBeNull(),
	);
	return {
		host,
		events,
		form: fixture.querySelector('form'),
		trigger: fixture.querySelector('[name="trigger"]'),
	};
};

it('exposes read-only initial state and silently computes setup and reconnect state', async () => {
	const detached = document.createElement('form-required-if');
	expect(detached.isRequired).toBe(false);
	expect(
		Object.getOwnPropertyDescriptor(
			FormRequiredIfElement.prototype,
			'isRequired',
		).set,
	).toBeUndefined();
	const { host, events, trigger, form } = await setup('yes');
	expect(host.isRequired).toBe(true);
	expect(events).toHaveLength(0);
	host.remove();
	expect(host.isRequired).toBe(true);
	trigger.value = '';
	form.appendChild(host);
	await waitFor(() =>
		expect(host.querySelector('input').required).toBe(false),
	);
	expect(host.isRequired).toBe(false);
	expect(events).toHaveLength(0);
});

it('notifies only committed requirement transitions without exposing values', async () => {
	const { host, events, trigger, form } = await setup();
	trigger.value = 'yes';
	fireEvent.input(trigger);
	fireEvent.change(trigger);
	expect(host.isRequired).toBe(true);
	expect(host.refresh()).toBe(true);
	host.indicator = 'Required';
	host.indicatorPosition = 'before';
	expect(events).toHaveLength(1);
	expect(events[0].target).toBe(host);
	expect(events[0].detail).toEqual({
		isRequired: true,
		previousIsRequired: false,
	});
	expect(events[0].bubbles).toBe(true);
	expect(events[0].composed).toBe(true);
	expect(events[0].cancelable).toBe(false);
	host.conditions = 'trigger=no';
	expect(host.isRequired).toBe(false);
	expect(events).toHaveLength(2);
	host.conditions = 'trigger=yes';
	form.reset();
	await waitFor(() => expect(host.isRequired).toBe(false));
	expect(events.map((event) => event.detail)).toEqual([
		{ isRequired: true, previousIsRequired: false },
		{ isRequired: false, previousIsRequired: true },
		{ isRequired: true, previousIsRequired: false },
		{ isRequired: false, previousIsRequired: true },
	]);
});

it('refreshes replaced condition and target fields synchronously without duplicate listeners', async () => {
	const { host, events, trigger, form } = await setup();
	const replacementTrigger = trigger.cloneNode();
	replacementTrigger.value = 'yes';
	trigger.replaceWith(replacementTrigger);
	const oldField = host.querySelector('input');
	const field = oldField.cloneNode();
	field.value = 'Preserve this';
	oldField.replaceWith(field);
	expect(host.refresh()).toBe(true);
	expect(field.required).toBe(true);
	expect(host.isRequired).toBe(true);
	expect(field.value).toBe('Preserve this');
	expect(events).toHaveLength(1);
	host.refresh();
	host.refresh();
	replacementTrigger.value = '';
	fireEvent.input(replacementTrigger);
	expect(field.required).toBe(false);
	expect(events).toHaveLength(2);
	expect(form.querySelectorAll('label span')).toHaveLength(1);
});

it('refresh throws explicitly when disconnected or without a target and can run before scheduled setup', () => {
	const host = document.createElement('form-required-if');
	expect(() => host.refresh()).toThrow(
		expect.objectContaining({ name: 'InvalidStateError' }),
	);
	fixture = document.createElement('div');
	fixture.appendChild(host);
	document.body.appendChild(fixture);
	expect(() => host.refresh()).toThrow(
		expect.objectContaining({ name: 'NotFoundError' }),
	);
	host.innerHTML = '<label for="early">Details</label><input id="early">';
	expect(host.refresh()).toBe(false);
	expect(host.querySelector('input').required).toBe(false);
});

it('keeps early required refresh silent and cancels duplicate scheduled setup', async () => {
	fixture = document.createElement('form');
	fixture.innerHTML = `
		<input name="trigger" value="yes">
		<form-required-if conditions="trigger=yes" indicator="*">
			<label for="early-required">Details</label>
			<input id="early-required">
		</form-required-if>
	`;
	const host = fixture.querySelector('form-required-if');
	const events = [];
	host.addEventListener('form-required-if:change', (event) =>
		events.push(event),
	);
	document.body.appendChild(fixture);
	expect(host.refresh()).toBe(true);
	await new Promise((resolve) => requestAnimationFrame(resolve));
	expect(host.isRequired).toBe(true);
	expect(host.querySelectorAll('label span')).toHaveLength(1);
	expect(events).toHaveLength(0);
});

const read = (path) => readFileSync(resolve(path), 'utf8');
const manifest = JSON.parse(read('custom-elements.json'));
const source = manifest.modules.find(
	(entry) => entry.path === 'form-required-if.js',
);
const component = source.declarations.find(
	(entry) => entry.name === 'FormRequiredIfElement',
);

it('exposes reflected configuration, state, command and event to manifest consumers', () => {
	expect(component.attributes.map((attribute) => attribute.name)).toEqual(
		FormRequiredIfElement.observedAttributes,
	);
	for (const attribute of component.attributes) {
		const member = component.members.find(
			(entry) => entry.attribute === attribute.name,
		);
		expect(member).toMatchObject({
			kind: 'field',
			reflects: true,
			type: { text: 'string | null' },
		});
		const descriptor = Object.getOwnPropertyDescriptor(
			FormRequiredIfElement.prototype,
			member.name,
		);
		expect(descriptor.get).toBeTypeOf('function');
		expect(descriptor.set).toBeTypeOf('function');
	}
	expect(component.members).toContainEqual(
		expect.objectContaining({
			name: 'isRequired',
			readonly: true,
			type: { text: 'boolean' },
		}),
	);
	expect(component.members).toContainEqual(
		expect.objectContaining({
			kind: 'method',
			name: 'refresh',
			return: { type: { text: 'boolean' } },
		}),
	);
	expect(component.events).toContainEqual(
		expect.objectContaining({
			name: 'form-required-if:change',
			type: { text: 'CustomEvent<FormRequiredIfChangeDetail>' },
		}),
	);
});

it('resolves class and automatic-registration modules and published declarations', () => {
	expect(source.exports.map((entry) => entry.kind)).toEqual(['js']);
	for (const [path, name, kind] of [
		['index.js', 'FormRequiredIfElement', 'js'],
		['define.js', 'form-required-if', 'custom-element-definition'],
		['define.js', 'defineFormRequiredIf', 'js'],
	]) {
		expect(
			manifest.modules.find((entry) => entry.path === path)?.exports,
		).toContainEqual(expect.objectContaining({ name, kind }));
	}
	const pkg = JSON.parse(read('package.json'));
	expect(pkg.exports['./define.js'].types).toBe('./define.d.ts');
	expect(pkg.files).toContain('define.d.ts');
});
