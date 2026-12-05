# Required If Web Component

[![npm version](https://img.shields.io/npm/v/@aarongustafson/form-required-if.svg)](https://www.npmjs.com/package/@aarongustafson/form-required-if)
[![CI status](https://img.shields.io/github/actions/workflow/status/aarongustafson/form-required-if/ci.yml?branch=main&label=CI)](https://github.com/aarongustafson/form-required-if/actions/workflows/ci.yml)
[![Minified + gzipped size](https://img.shields.io/bundlejs/size/@aarongustafson/form-required-if?format=minzip&label=min%2Bgzip)](https://bundlejs.com/?q=@aarongustafson/form-required-if)
[![License](https://img.shields.io/npm/l/@aarongustafson/form-required-if)](https://github.com/aarongustafson/form-required-if/blob/main/LICENSE)
[![Type definitions](https://img.shields.io/npm/types/@aarongustafson/form-required-if)](https://github.com/aarongustafson/form-required-if/blob/main/form-required-if.d.ts)

Currently, HTML only supports making a field required or optional. Sometimes you need a field to be required only when certain other fields have a (particular) value. The `form-required-if` web component enables that.

## TypeScript & Framework Support

- Ships with `.d.ts` definitions so editors and TypeScript builds get full type information for `FormRequiredIfElement`.
- `conditions`, `indicator`, and `indicatorPosition` reflect their attributes.
- Properties assigned before definition are replayed through their setters on connection.
- Class-only imports don’t register the element. Importing `define.js` registers it and supplies the same element and event types.

## Demos

- [Comprehensive Demo](https://aarongustafson.github.io/form-required-if/demo/) ([Source](./demo/index.html))
- [ESM.sh CDN Demo](https://aarongustafson.github.io/form-required-if/demo/esm.html) ([Source](./demo/esm.html))
- [unpkg CDN Demo](https://aarongustafson.github.io/form-required-if/demo/unpkg.html) ([Source](./demo/unpkg.html))

## Installation

```bash
npm install @aarongustafson/form-required-if
```

## Usage

### Option 1: Import the class and define manually

Import the class and define the custom element with your preferred tag name:

```javascript
import { FormRequiredIfElement } from '@aarongustafson/form-required-if';

// Define with default name
customElements.define('form-required-if', FormRequiredIfElement);

// Or define with a custom name
customElements.define('my-conditional-required', FormRequiredIfElement);
```

### Option 2: Auto-define the custom element (browser environments only)

Use the guarded definition helper to register the element when `customElements` is available:

```javascript
import '@aarongustafson/form-required-if/define.js';
```

If you prefer to control when the element is registered, call the helper directly:

```javascript
import { defineFormRequiredIf } from '@aarongustafson/form-required-if/define.js';

defineFormRequiredIf();
```

You can also include the guarded script from HTML:

```html
<script
	src="./node_modules/@aarongustafson/form-required-if/define.js"
	type="module"
></script>
```

### CDN Usage

You can also use the component directly from a CDN:

```html
<script
	src="https://unpkg.com/@aarongustafson/form-required-if@latest/define.js"
	type="module"
></script>
```

## API

### Configuration

| Attribute            | Property            | Behavior                                                                                                                                                                |
| -------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `conditions`         | `conditions`        | OR-separated `name=value` pairs. `*` matches a nonempty value. Changes recompute requirements immediately after setup.                                                  |
| `indicator`          | `indicator`         | Optional authored text or trusted HTML added to the label. Changes replace the cue immediately. Missing or empty values produce no cue.                                 |
| `indicator-position` | `indicatorPosition` | `before` or `after` the label text. Missing or empty values use `after`; other non-`after` values currently behave as `before`. Changes reposition the cue immediately. |

For example, `email=*||contact-method=phone` makes the field required when
either the email is nonempty or the contact method is `phone`.

These properties return the authored attribute string, or `null` when absent,
not the effective default. Set `null` or `undefined` to remove an attribute.
Use complete `name=value` pairs; a malformed condition without `=` throws
during parsing.

### State and commands

`isRequired` is a read-only boolean describing the last evaluated conditional
requirement, not native field validity. It starts as `false`, becomes current
during the first connected animation frame, and updates on native `input` and
`change`, reset, live `conditions` changes, and `refresh()`. While detached it
retains its last value, which can be stale until reconnection.

Call `refresh()` after changing condition values programmatically or replacing
condition fields, the managed field, or its label. It synchronously rediscovers
the first eligible field and containing form, clears cached condition-field
references, and recomputes native required, ARIA, and indicator state without
replacing field nodes or moving focus. It returns `isRequired`; `false` means
optional, not a failed operation. Use the native field’s `checkValidity()` or
`reportValidity()` for validation.

```javascript
const conditional = document.querySelector('form-required-if');
document.querySelector('[name="contact-method"]').value = 'email';
const required = conditional.refresh();
```

Calling `refresh()` before the scheduled first setup completes performs that
setup synchronously. A disconnected call throws a `DOMException` named
`InvalidStateError`; a connected component without an eligible field throws
`NotFoundError`. Automatic setup without a field does not enforce a requirement.
Adding a field later requires `refresh()` or reconnection.

### Events

Listen for `form-required-if:change` on the host or an ancestor. It bubbles,
crosses enclosing shadow boundaries (`composed: true`), and is not cancelable.
It fires after native `required`, `aria-required`, `isRequired`, and indicator
visibility are updated.

```javascript
conditional.addEventListener('form-required-if:change', (event) => {
	const { isRequired, previousIsRequired } = event.detail;
	// Update application state without reading or logging entered values.
});
```

The detail contains only those two booleans, not field references or entered
values. Only actual requirement changes notify: interaction, deferred reset,
live `conditions` changes, or an explicit refresh. Equivalent repeated checks
and indicator-only updates stay silent. Initial setup and reconnection are
silent, including setup performed by an early `refresh()` call. Native field
events remain separate; this event does not report overall form validity.

### Localization

Author translated labels, instructions, and `indicator` content in your markup.
The component has no built-in human-language UI and needs no translation
catalog. Native validation messages come from the browser. `indicator` remains
trusted text/HTML decoration, not a renamed message API.

## Markup Assumptions

The component manages its first descendant `input` (excluding submit, image,
and button inputs), `select`, or `textarea`. It resolves condition names in its
containing form, or the document body when there is no containing form.
Missing condition fields are ignored. Call `refresh()` after replacing a
previously resolved condition field; reconnecting also clears those references.

## Implementation notes

1. **Field markup changes.** When the field is in its required state, it will receive both the `required` and `aria-required="true"` attributes.
1. **Required indicator.** If you include a `indicator`, it will be injected into the label at the appropriate position (before or after the label text). If your indicator is HTML, that is what will be inserted. When the value is just text, it will be injected inside a `span`. In either case, the root element of the indicator will be set to both `hidden` and `aria-hidden="true"` while the field is not required. Those will be removed when the field is in its required state.

Changing `indicator` or `indicator-position` updates the indicator immediately
and preserves its current required/optional visibility. Removing and restoring
the indicator does not change the field’s requirement or move focus.

## Examples

### Basic Usage

```html
<form>
	<label for="email">Email</label>
	<input type="email" id="email" name="email" />

	<form-required-if conditions="email=*" indicator="*">
		<label for="phone">Phone (required if email provided)</label>
		<input type="tel" id="phone" name="phone" />
	</form-required-if>

	<button type="submit">Submit</button>
</form>
```

### Multiple Conditions (OR logic)

```html
<form-required-if conditions="email=*||phone=*" indicator="<b>*</b>">
	<label for="name">Name (required if email OR phone provided)</label>
	<input type="text" id="name" name="name" />
</form-required-if>
```

### Specific Value Conditions

```html
<form-required-if conditions="contact-method=email" indicator="*">
	<label for="email">Email Address</label>
	<input type="email" id="email" name="email" />
</form-required-if>
```

### Checkbox Conditions

```html
<form-required-if conditions="newsletter=yes" indicator="*">
	<label for="email">Email (required for newsletter)</label>
	<input type="email" id="email" name="email" />
</form-required-if>
```

### Custom Indicator Positioning

```html
<form-required-if
	conditions="email=*"
	indicator="*"
	indicator-position="before"
>
	<label for="phone">Phone</label>
	<input type="tel" id="phone" name="phone" />
</form-required-if>
```

## Required instructions and demo styles

The component doesn’t paint fields, move focus, or replace native validation.
It updates `required`, `aria-required`, and the optional authored indicator.
Keep a visible label and explain the condition before someone needs to meet it.
Use `aria-describedby` to associate additional instructions with the field.
Don’t rely on a changed color or an unexplained asterisk.

The demos pair reading surfaces with `CanvasText`/`Canvas`, buttons and inline
code with `ButtonText`/`ButtonFace`, and fields and code blocks with
`FieldText`/`Field`. They leave native keyboard focus intact. Supporting text
inherits its surface’s foreground; the Canvas-backed footer uses an 80%
foreground mix, with full-strength fallbacks for unsupported mixing, forced
colors, and increased contrast.
Forced-color rules give fields and code blocks a solid `Field` backplate and
buttons and standalone inline code a solid `ButtonFace` backplate, including
button hover. They don’t rely on gradients that the browser may suppress.

Required labels retain the deliberate black-on-pink example theme, with a
border beside the label. These are demo styles, not component defaults.
Where an example already has supporting text, `aria-describedby` references
that text rather than adding a second instruction. The text stays visible
outside the label, so it contributes to the field’s description rather than
repeating in its accessible name. Examples without supporting text keep their
existing labels and explanations. Native required-field validation and authored
indicators still communicate the changing state without live announcements.
Translate labels, conditional instructions, and `indicator` content in your
markup. Native validation messages come from the browser.

Without JavaScript, or if the module fails to load, the demos keep their native
fields available and explain which details to provide. Conditional requirements
aren’t enforced without the enhancement; validate them on the server as well.
The “Other” examples hide their dependent field only after registration and
keep entered values when another option is selected.

The demo forms are validation-only, not message-sending examples. Each uses
`method="dialog"` outside a `<dialog>`: native submission first checks validity,
then the dialog submission method returns without navigating or sending form
data because there’s no ancestor dialog to close. The submit buttons say “Check
details”; valid entries remain in place. This doesn’t depend on an event handler,
so it also works without JavaScript or when registration or component loading
fails. Reset buttons still clear entries through native form behavior. If you
adapt the examples for a real service, choose its submission method and endpoint
and validate the conditional requirements on that server.

Disconnecting removes the generated indicator, detaches form listeners, and
cancels pending setup and reset work. It retains the field’s value and current
native `required` and `aria-required` state while detached. On reconnection,
the component finds its field and containing form again, evaluates the current
conditions, and recreates the indicator with matching visibility. Moving it to
another form uses that form’s condition fields. Reset evaluation runs in the
next animation frame, after native values have reset. Calling `refresh()` from
a reset listener reads the values available during that listener; it preserves
the deferred check needed after the browser finishes resetting.

Treat `indicator` HTML as trusted author content: the component inserts it as
markup, not sanitized text. Don’t put untrusted input in that attribute. Use
paired foreground/background colors when customizing the examples, and check
text, boundaries, and focus against their actual adjacent surfaces.

The browser suite checks the study’s 19 distinct six-color palettes (62
observations), the retained required-label theme, light/dark rendering, native
validation and keyboard focus, reset, narrow layouts with enlarged text, and
JavaScript/module failure. CDN tests substitute local modules to keep them
deterministic; they don’t verify CDN availability. Forced-color emulation and
palette substitution don’t establish OS-level painting or assistive-technology
conformance. Manual Windows themes, screen readers, and browser UI zoom still
need review. Ubuntu WebKit’s known dark `ButtonText`/`ButtonFace` contrast
limitation has a narrowly scoped expected-failure test; other checks retain
their normal thresholds.

## Browser Support

This web component works in all modern browsers that support:

- Custom Elements v1
- ES Modules (for module usage)

For older browsers, you may need polyfills for Custom Elements.

## Development

Browser CI uses the official Playwright image rather than downloading browser
engines and system packages on each run. Keep its version in
`.github/workflows/ci.yml` aligned with the locked Playwright packages;
`test/browser-ci.test.js` checks that match and the suite/job timeout ordering.
CI uses one worker with a 10-minute suite limit inside a 20-minute job.
Failed tests retain traces in `test-results/`, uploaded as
`browser-failure-evidence` for seven days. Inspect a downloaded trace with
`npx playwright show-trace path/to/trace.zip`. Traces can include page and
network data, so review their contents before sharing.

### Testing

```bash
# Run tests
npm test

# Run tests once
npm run test:run

# Check class-only and registration-only TypeScript consumers separately
npm run test:types

# Run tests with UI
npm run test:ui

# Run tests with coverage
npm run test:coverage

# Install browser engines once, then run with one worker
npx playwright install chromium firefox webkit
npm run test:browser

# Serve the demos locally without caching (defaults to port 4191)
npm run preview
# Use a separate port for a preview alongside browser tests
PORT=3014 npm run preview
```

### Linting and Formatting

```bash
# Lint code
npm run lint

# Format code
npm run format
```
