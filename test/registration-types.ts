import { defineFormRequiredIf } from '@aarongustafson/form-required-if/define.js';

const registered: boolean = defineFormRequiredIf();
const host = document.createElement('form-required-if');
const required: boolean = host.isRequired;
const result: boolean = host.refresh();
host.addEventListener('form-required-if:change', (event) => {
	const previous: boolean = event.detail.previousIsRequired;
	void previous;
});
void [registered, required, result];
