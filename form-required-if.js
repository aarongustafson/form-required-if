/** @typedef {{ isRequired: boolean, previousIsRequired: boolean }} FormRequiredIfChangeDetail */

/**
 * Enhance a native field with conditional required state; importing is class-only.
 * @element form-required-if
 * @fires {CustomEvent<FormRequiredIfChangeDetail>} form-required-if:change - Bubbling,
 * composed, non-cancelable notification after a requirement change. Setup/reconnect are silent.
 */
export class FormRequiredIfElement extends HTMLElement {
	static get observedAttributes() {
		return ['conditions', 'indicator', 'indicator-position'];
	}

	constructor() {
		super();
		this.__$field = null;
		this.__$form = null;
		this.__$fields = {};
		this.__conditions = [];
		this.__indicator = null;
		this.__indicator_position = 'after';
		this.__boundCheckIfRequired = () => this.__checkIfRequired();
		this.__boundResetHandler = this.__handleReset.bind(this);
		this.__rafId = null;
		this.__resetRafId = null;
		this.__is_required = false;
		this.__connectedReady = false;
		this.__needsSync = false;
	}

	attributeChangedCallback(name, oldValue, newValue) {
		if (oldValue === newValue) {
			return;
		}
		switch (name) {
			case 'conditions':
				this.__conditions =
					FormRequiredIfElement.__parseConditions(newValue);
				this.__$fields = {};
				if (this.isConnected && this.__$field) {
					this.__checkIfRequired();
				}
				break;
			case 'indicator':
				this.__indicator = newValue;
				if (this.isConnected && this.__$field) {
					this.__resetIndicator();
				}
				break;
			case 'indicator-position':
				this.__indicator_position = newValue || 'after';
				if (this.isConnected && this.__$field) {
					this.__resetIndicator();
				}
				break;
		}
	}

	get conditions() {
		return this.getAttribute('conditions');
	}
	set conditions(value) {
		if (value === null || value === undefined) {
			this.removeAttribute('conditions');
		} else {
			this.setAttribute('conditions', value);
		}
	}

	get indicator() {
		return this.getAttribute('indicator');
	}
	set indicator(value) {
		if (value === null || value === undefined) {
			this.removeAttribute('indicator');
		} else {
			this.setAttribute('indicator', value);
		}
	}

	get indicatorPosition() {
		return this.getAttribute('indicator-position');
	}
	set indicatorPosition(value) {
		if (value === null || value === undefined) {
			this.removeAttribute('indicator-position');
		} else {
			this.setAttribute('indicator-position', value);
		}
	}

	/** Last evaluated requirement; retained while detached, initially false. */
	get isRequired() {
		return this.__is_required;
	}

	/**
	 * Rediscover the field and form, then synchronously recompute required state.
	 * @returns {boolean} Whether the managed field is required, not its validity.
	 * @throws {DOMException} InvalidStateError if detached; NotFoundError if no field exists.
	 */
	refresh() {
		if (!this.isConnected) {
			throw new DOMException(
				'Connect form-required-if before calling refresh().',
				'InvalidStateError',
			);
		}
		const field = this.__findField();
		if (!field) {
			throw new DOMException(
				'form-required-if requires an input, select, or textarea.',
				'NotFoundError',
			);
		}
		const emitChanges = this.__connectedReady;
		if (this.__rafId !== null) {
			cancelAnimationFrame(this.__rafId);
			this.__rafId = null;
		}
		this.__bindField(field);
		this.__checkIfRequired(emitChanges);
		return this.isRequired;
	}

	__findField() {
		return this.querySelector(
			'input:not([type=submit],[type=image],[type=button]),select,textarea',
		);
	}

	__upgradeProperty(prop) {
		if (Object.prototype.hasOwnProperty.call(this, prop)) {
			const value = this[prop];
			delete this[prop];
			this[prop] = value;
		}
	}

	connectedCallback() {
		this.__upgradeProperty('conditions');
		this.__upgradeProperty('indicator');
		this.__upgradeProperty('indicatorPosition');
		this.__$form = this.closest('form') || document.body;
		this.__addObservers();
		this.__rafId = requestAnimationFrame(() => {
			this.__rafId = null;
			if (!this.isConnected) {
				return;
			}
			this.__bindField(this.__findField());
			this.__checkIfRequired(false);
		});
	}

	__bindField(field) {
		const form = this.closest('form') || document.body;
		const formChanged = form !== this.__$form;
		// Rebinding on the same form can skip a listener during reset dispatch.
		if (formChanged) {
			this.__removeObservers();
		}
		this.__$indicator?.remove();
		this.__$indicator = null;
		this.__$field = field;
		this.__$form = form;
		this.__conditions = FormRequiredIfElement.__parseConditions(
			this.conditions,
		);
		this.__$fields = {};
		this.__indicator = this.indicator;
		this.__indicator_position = this.indicatorPosition || 'after';
		this.__needsSync = true;
		this.__connectedReady = Boolean(field);
		if (formChanged) {
			this.__addObservers();
		}
		this.__prepareIndicator();
	}

	__addObservers() {
		if (!this.__$form) {
			return;
		}
		this.__$form.addEventListener('reset', this.__boundResetHandler, false);
		this.__$form.addEventListener(
			'change',
			this.__boundCheckIfRequired,
			false,
		);
		this.__$form.addEventListener(
			'input',
			this.__boundCheckIfRequired,
			false,
		);
	}

	__handleReset() {
		if (this.__resetRafId !== null) {
			cancelAnimationFrame(this.__resetRafId);
		}
		this.__resetRafId = requestAnimationFrame(() => {
			this.__resetRafId = null;
			if (this.isConnected) {
				this.__checkIfRequired();
			}
		});
	}

	disconnectedCallback() {
		this.__cancelPendingWork();
		this.__removeObservers();
		this.__$indicator?.remove();
		this.__$indicator = null;
		this.__$field = null;
		this.__$form = null;
		this.__$fields = {};
		this.__connectedReady = false;
	}

	__cancelPendingWork() {
		if (this.__rafId !== null) {
			cancelAnimationFrame(this.__rafId);
			this.__rafId = null;
		}
		if (this.__resetRafId !== null) {
			cancelAnimationFrame(this.__resetRafId);
			this.__resetRafId = null;
		}
	}

	__removeObservers() {
		if (this.__$form) {
			this.__$form.removeEventListener(
				'reset',
				this.__boundResetHandler,
				false,
			);
			this.__$form.removeEventListener(
				'change',
				this.__boundCheckIfRequired,
				false,
			);
			this.__$form.removeEventListener(
				'input',
				this.__boundCheckIfRequired,
				false,
			);
		}
	}

	__syncIndicator() {
		if (!this.__$indicator) {
			return;
		}
		if (this.__is_required) {
			this.__$indicator.hidden = false;
			this.__$indicator.removeAttribute('aria-hidden');
		} else {
			this.__$indicator.hidden = true;
			this.__$indicator.setAttribute('aria-hidden', 'true');
		}
	}

	__prepareIndicator() {
		if (!this.__indicator) {
			return;
		}

		const $label = this.querySelector('label');
		if (!$label) {
			return;
		}
		const [$label_start, $label_end] =
			FormRequiredIfElement.__getLabelBoundaries($label);
		FormRequiredIfElement.__trimTextNodes($label);

		const fragment = document.createDocumentFragment();
		// Check if indicator is HTML (starts with '<')
		if (this.__indicator.charCodeAt(0) !== 60) {
			// 60 is '<'
			const $span = document.createElement('span');
			$span.textContent = this.__indicator;
			fragment.appendChild($span);
		} else {
			const $template = document.createElement('template');
			$template.innerHTML = this.__indicator;
			fragment.appendChild($template.content.cloneNode(true));
		}
		this.__$indicator = fragment.firstElementChild;
		if (!this.__$indicator) {
			return;
		}

		this.__syncIndicator();

		if (this.__indicator_position === 'after') {
			if ($label_end.nextSibling) {
				$label.insertBefore(this.__$indicator, $label_end.nextSibling);
			} else {
				$label.appendChild(this.__$indicator);
			}
		} else {
			$label.insertBefore(this.__$indicator, $label_start);
		}
	}

	__resetIndicator() {
		if (this.__$indicator && this.__$indicator.parentNode) {
			this.__$indicator.parentNode.removeChild(this.__$indicator);
		}
		this.__$indicator = null;
		this.__$indicator_placeholder = null;
		this.__prepareIndicator();
	}

	__makeFieldRequired() {
		if (!this.__$field) {
			return;
		}
		this.__$field.required = true;
		this.__$field.setAttribute('aria-required', 'true');
		this.__is_required = true;
		this.__syncIndicator();
	}

	__makeFieldOptional() {
		if (!this.__$field) {
			return;
		}
		this.__$field.required = false;
		this.__$field.removeAttribute('aria-required');
		this.__is_required = false;
		this.__syncIndicator();
	}

	__checkIfRequired(emitChanges = this.__connectedReady) {
		if (!this.__$field) {
			return;
		}
		let should_be_required = false;

		// Use for loop instead of forEach for better performance
		// Can break early when condition is met
		for (let i = 0; i < this.__conditions.length; i++) {
			const { name, value } = this.__conditions[i];

			// If we have a form, use form.elements, otherwise query by name
			let $field = this.__$fields[name];
			if (!$field) {
				$field =
					this.__$form?.elements?.[name] ||
					this.__$form?.querySelector(`[name="${name}"]`);
				if ($field) {
					this.__$fields[name] = $field;
				}
			}
			if (!$field) {
				continue;
			}

			const current_value =
				FormRequiredIfElement.__getCurrentValue($field);
			if (FormRequiredIfElement.__valuesMatch(value, current_value)) {
				should_be_required = true;
				break; // Early exit - OR logic means we're done
			}
		}

		const previousIsRequired = this.isRequired;
		if (should_be_required !== previousIsRequired || this.__needsSync) {
			this.__needsSync = false;
			if (should_be_required) {
				this.__makeFieldRequired();
			} else {
				this.__makeFieldOptional();
			}
		}
		if (emitChanges && should_be_required !== previousIsRequired) {
			this.dispatchEvent(
				new CustomEvent('form-required-if:change', {
					bubbles: true,
					composed: true,
					detail: {
						isRequired: should_be_required,
						previousIsRequired,
					},
				}),
			);
		}
	}

	// Static utility methods
	static __getLabelBoundaries($label) {
		const $children = $label.childNodes;
		let $first_child = $label.firstChild;
		let $last_child = $label.lastChild;
		const contains_field = $label.matches(':has(input,select,textarea)');

		// Use Node constants for better performance
		const TEXT_NODE = 3;
		const ELEMENT_NODE = 1;

		// skip empty text nodes
		while (
			$first_child.nodeType === TEXT_NODE &&
			$first_child.textContent.trim() === ''
		) {
			if ($first_child.nextSibling) {
				$first_child = $first_child.nextSibling;
			} else {
				break;
			}
		}
		while (
			$last_child.nodeType === TEXT_NODE &&
			$last_child.textContent.trim() === ''
		) {
			if ($last_child.previousSibling) {
				$last_child = $last_child.previousSibling;
			} else {
				break;
			}
		}

		// with a field in the label, the calculation is a bit more complicated
		if (contains_field) {
			// field comes first
			if (
				$first_child.nodeType === ELEMENT_NODE &&
				$first_child.matches('input,select,textarea') &&
				$first_child.nextSibling
			) {
				$first_child = $first_child.nextSibling;
			}
			// field comes somewhere in the middle
			else {
				// Use traditional for loop instead of spread + find for better performance
				let $field = null;
				for (let i = 0; i < $children.length; i++) {
					const $child = $children[i];
					if (
						$child.nodeType === ELEMENT_NODE &&
						$child.matches('input,select,textarea')
					) {
						$field = $child;
						break;
					}
				}
				if ($field) {
					$last_child = $field.previousSibling
						? $field.previousSibling
						: $field;
				}
			}
		}
		return [$first_child, $last_child];
	}

	static __trimTextNodes($label) {
		const TEXT_NODE = 3;
		const $children = $label.childNodes;
		// Use traditional for loop instead of spread + forEach
		for (let i = 0; i < $children.length; i++) {
			const $node = $children[i];
			if (
				$node.nodeType === TEXT_NODE &&
				$node.textContent.trim() !== ''
			) {
				$node.textContent = $node.textContent.trim();
			}
		}
	}

	static __getCurrentValue($field) {
		// Single checkbox
		if ($field.type === 'checkbox' && !$field.length) {
			// Only return the value if the checkbox is actually checked
			if ($field.checked) {
				// Return the value, defaulting to "on" if not explicitly set
				return $field.value || 'on';
			}
			return '';
		}

		// Checkbox array (multiple checkboxes with same name)
		if ($field.length && $field[0].type && $field[0].type === 'checkbox') {
			const value = [];
			// Use forward loop to avoid reverse() call
			for (let i = 0; i < $field.length; i++) {
				const $current_field = $field[i];
				if ($current_field.checked) {
					value.push($current_field.value);
				}
			}
			return value;
		}

		// Radio buttons and other inputs
		return $field.value;
	}

	static __valuesMatch(condition_value, current_value) {
		// Use strict equality and early returns for better performance
		if (condition_value === current_value) {
			return true;
		}

		if (condition_value === '*' && current_value !== '') {
			return true;
		}

		if (
			Array.isArray(current_value) &&
			current_value.includes(condition_value)
		) {
			return true;
		}

		return false;
	}
	static __parseConditions(conditionsAttr) {
		return conditionsAttr
			? conditionsAttr.split('||').map((condition) => {
					const [name, value] = condition.split('=');
					return { name: name.trim(), value: value.trim() };
				})
			: [];
	}
}
