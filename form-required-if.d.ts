export interface FormRequiredIfChangeDetail {
	readonly isRequired: boolean;
	readonly previousIsRequired: boolean;
}

export interface FormRequiredIfEventMap extends HTMLElementEventMap {
	'form-required-if:change': CustomEvent<FormRequiredIfChangeDetail>;
}

/** Conditional required-state enhancement for the first eligible native field. */
export class FormRequiredIfElement extends HTMLElement {
	/** Reflected authored conditions; null when absent. Changes recompute live. */
	get conditions(): string | null;
	set conditions(value: string | null | undefined);
	/** Reflected trusted text/HTML; null when absent. Changes replace the cue live. */
	get indicator(): string | null;
	set indicator(value: string | null | undefined);
	/** Reflected authored position; null when absent (effective default: after). */
	get indicatorPosition(): string | null;
	set indicatorPosition(value: string | null | undefined);

	/** Last evaluated requirement; false before setup and retained while detached. */
	readonly isRequired: boolean;
	/**
	 * Rediscover the field/form and recompute synchronously; not native validity.
	 * @throws {DOMException} InvalidStateError if detached; NotFoundError if no eligible field exists.
	 */
	refresh(): boolean;

	addEventListener<K extends keyof FormRequiredIfEventMap>(
		type: K,
		listener: (
			this: FormRequiredIfElement,
			event: FormRequiredIfEventMap[K],
		) => unknown,
		options?: boolean | AddEventListenerOptions,
	): void;
	addEventListener(
		type: string,
		listener: EventListenerOrEventListenerObject | null,
		options?: boolean | AddEventListenerOptions,
	): void;
	removeEventListener<K extends keyof FormRequiredIfEventMap>(
		type: K,
		listener: (
			this: FormRequiredIfElement,
			event: FormRequiredIfEventMap[K],
		) => unknown,
		options?: boolean | EventListenerOptions,
	): void;
	removeEventListener(
		type: string,
		listener: EventListenerOrEventListenerObject | null,
		options?: boolean | EventListenerOptions,
	): void;
}

declare global {
	interface HTMLElementTagNameMap {
		'form-required-if': FormRequiredIfElement;
	}
}
