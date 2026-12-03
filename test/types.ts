import {
	FormRequiredIfElement,
	type FormRequiredIfChangeDetail,
} from '@aarongustafson/form-required-if';

const component = new FormRequiredIfElement();
const required: boolean = component.isRequired;
const refreshed: boolean = component.refresh();
component.conditions = null;
component.conditions = undefined;
component.indicator = undefined;
component.indicatorPosition = undefined;
// @ts-expect-error Derived state is read-only.
component.isRequired = false;
component.addEventListener('form-required-if:change', function (event) {
	const host: FormRequiredIfElement = this;
	const detail: FormRequiredIfChangeDetail = event.detail;
	const previous: boolean = detail.previousIsRequired;
	// @ts-expect-error Private field values are not exposed.
	event.detail.value;
	void [host, previous];
});
component.addEventListener('click', (event) => {
	const x: number = event.clientX;
	void x;
});
const listener = (event: CustomEvent<FormRequiredIfChangeDetail>) => {
	const value: boolean = event.detail.isRequired;
	void value;
};
component.addEventListener('form-required-if:change', listener);
component.removeEventListener('form-required-if:change', listener);
component.addEventListener('anything', null);
void [required, refreshed];
