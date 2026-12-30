# Contributing

## Editing examples

Edit component markup, wording, and styles in [examples/](examples/README.md).
Run `npm run examples:build` and commit the generated demos and catalog with
their sources. `npm run examples:check` checks for stale output;
`npm run pages:build` stages the public site under `_site/` without deploying it.

The catalog includes all 14 examples. The 12 local examples support inline
Storybook rendering; the two CDN registration examples remain excluded.
Keep condition fields and dependent fields in the same authored form, including
in displayed snippets. These validation-only demos use `method="dialog"` outside
a dialog to retain native validation without sending data or navigating, even
when JavaScript fails. No demo submit handler is needed.

## Development Setup

Use Node.js 26, then install the npm version declared in `package.json`:

```sh
npm install -g npm@12.2.3 --ignore-scripts
```

Install from the lockfile with
`npm ci --strict-allow-scripts --allow-git=none --allow-remote=none`.
Run `npm run lint`, `npm run test:run`, and any declared `npm run test:types`
before opening a PR. Existing browser checks still apply.

### Dependency install scripts

CI checks a clean install with npm 12 on Linux, and on macOS ARM when requested
through the manual workflow option. It rejects
unreviewed dependency install scripts and disallows Git and remote URL
dependencies. npm 12 requires Node.js 22.22.2, 24.15.0, or newer compatible
releases; CI uses Node.js 26. The `packageManager` field records the tested
npm version; it doesn't install that version for you. This development
toolchain doesn't change the component's runtime requirements.

macOS ARM checks run only when you select **Run the optional macOS ARM npm 12
checks** under **Actions > CI > Run workflow**. The option is off by default.
Opting in adds macOS alongside Linux, with the same strict install, lint, and
unit checks. Failures still fail the run; an unrequested macOS check is not a
passing result.

Other CI jobs, Pages builds, and npm publishing use `npm ci --ignore-scripts`
so older npm versions cannot run dependency install scripts by ignoring
the npm 12 policy.

Workflow regressions accept a small set of reviewed commands, not arbitrary
shell programs. When you add a command form, update its explicit contract and
focused tests. These checks verify the authored workflows; they are not a
general-purpose shell security analyzer. Keep dependency installs and commands
that use them at the repository root, and pin npm again after changing Node.js.

Keep the reviewed tag check before production publishing. Metadata scripts
must retain their exact quoting, conditions, and failure handling. Diagnostics
cannot redirect output, except for the reviewed README conversion; literal
heredocs must use quoted delimiters. Changes to authored environment variables
also need an explicit reviewed contract.

These checks cover action-step environments and diagnostic shells too. Do not
interpolate Actions expressions into run blocks. Keep diagnostics output-only;
`printf` accepts the reviewed `%s\n` format. Retain the automatic Linux and
opt-in macOS npm 12 runner selection without matrix exclusions, and keep both
explicit dependency script denials.

Keep manual publishing dry-run by default, and set up Node.js 26 before npm
runs in the npm 12 job. Use a literal checkout-root working directory or
`${{ github.workspace }}`, without parent traversal or other expressions.

Release checks protect both `v*` tags and the `dry-run`/`publish` choices.
Keep script approvals package-specific and command syntax portable to container
`sh`. Changes to the legacy README conversion need an updated literal contract.

Publishing skips the automatic npm download cache and still installs the locked
dependencies. CI keeps its existing cache settings.

The lint plugins have scoped dependency overrides until their upstream parser
ranges include the security fixes. The HTML override selects
`eslint-plugin-html` 8.2.1 or newer for ESLint 10 compatibility and
`htmlparser2` 12 for patched `domutils`. The `eslint-plugin-lit-a11y` override
replaces only `parse5` 7 with patched 8.1.1 or newer. Keep its version selector:
the plugin's older tree adapters still need their unaffected parser majors.

Both parser overrides are outside the plugins' declared ranges. Keep
`test/lint-compatibility.test.js` passing when updating them, and remove each
override once a compatible upstream release no longer needs it. The shared
Open WC preset includes Lit template lint plugins, but the components don't
use Lit at runtime. These dependencies and overrides affect development tooling
only.

When dependencies change, run `npm install-scripts ls`.
Review each script before allowing it with
`npm install-scripts approve <package>` or denying it with
`npm install-scripts deny <package>`,
and commit the resulting `allowScripts` policy. Approvals are version-pinned
by default; denials apply to every version, so revisit them when updating those
packages. Do not approve all scripts without reviewing them. npm 12 normally
skips unapproved scripts without failing the install; CI uses
`--strict-allow-scripts` to make unreviewed scripts fail instead.

This project denies `fsevents` and `unrs-resolver` install scripts. The former
ships a prebuilt macOS binary, while the latter's postinstall attempts to
recover missing optional native bindings by downloading them. Install optional
dependencies normally rather than relying on that recovery; a platform without
the required binding may need a separately reviewed solution.

<!-- native-attribute-guidance:start f993ea9cba69b3bd285b0896205c9c6c41228cca -->

## Native attribute provenance

Document native attributes only when the component implementation gives them a
specific behavioral role. Do not enumerate every global HTML attribute.
When a documented attribute comes from a native interface, set
`inheritedFrom` to that defining interface. For `lang`, use:

<!-- prettier-ignore -->
```json
"inheritedFrom": {
  "name": "HTMLElement",
  "package": "global:"
}
```

Describe the component-specific effect and, where applicable, precedence,
inheritance or lookup, defaults, invalid values, and update or refresh behavior.
This provenance identifies the API origin; it does not describe DOM inheritance
of language or direction.

Keep component APIs, rich configuration properties, source/JSDoc comments,
README documentation, and manifest descriptions in sync. Translation-object
configuration remains a component API; document `lang` only when runtime code
actually consults it. Keep plural selection, dictionary selection, and automatic
translation distinct rather than treating every language feature as one behavior.

Apply the same provenance rule to other native attributes that affect behavior,
using the correct defining interface. Review class-member provenance separately
when a component overrides an inherited accessor. Keep manifests framework-neutral.

When manifest metadata changes, add or update a focused contract test covering
the relevant attribute or member. Verify that source/JSDoc behavior and the
manifest agree; do not rely on a generated inventory or broad snapshot to replace
the focused regression.

<!-- native-attribute-guidance:end -->

## CI while drafting

Draft pull requests run lint, unit tests, and declared type checks on Node.js 24.
Marking a pull request ready for review runs the full supported Node.js matrix,
coverage, and browser checks. Later pushes to a ready pull request, pushes to
`main`, and manual CI runs also receive full verification.

Lint runs once in the Node.js matrix. Node.js 22 runs the unit suite with coverage
instead of running it twice. Duplicate first-attempt PR runs are cancelled within
the same tested revision and draft or full-verification group. Returning a pull
request to draft lets an already-running full check finish; publication and
deployment are unchanged.
Skipped draft checks do not establish browser or release readiness. Wait for
full checks on the final revision before merging.

Non-PR CI runs use a unique group for each run. GitHub can replace pending runs
in a shared group even when cancellation of running jobs is disabled.

Only first attempts in the same tested revision and draft or ready state share a
pull-request concurrency group. Separate revision and state groups prevent delayed
events from cancelling current full verification. Retried runs use their own run
ID so an older draft retry cannot cancel newer full verification.
Matrix fail-fast is disabled so a failing Node version cannot cancel the other
versions or suppress the only lint run.

### Cancelling obsolete revisions

The separate `Cancel obsolete CI` workflow saves minutes without sharing a
cross-revision concurrency group. It runs trusted default-branch code, never PR
code, and receives `actions: write` only in its cleanup job. Verification jobs
keep their existing read-only token.

Cleanup queries active runs rather than scanning completed history. It checks
the live PR head, CI workflow identity, PR and repository identity,
run number, attempt, and commit ancestry before requesting cancellation of an
older run. It rechecks the PR and target run before each request. Same-head runs,
explicit retries, missing PR associations, and ambiguous force-push histories are
retained. API failures fail the cleanup job visibly; they never skip verification.
Cancellation requests are asynchronous, and GitHub provides no atomic
compare-and-cancel operation. A retry or PR update racing the final request
cannot be ruled out; revision-isolated checks do not depend on cleanup succeeding.

This workflow only starts after its file reaches the default branch. The
`workflow_run` requested event does not fire for retries, so explicit retries do
not start cleanup. Each initial PR CI run adds one short cleanup job; some obsolete
work may finish before cleanup runs. Validate the first live cleanup after merging
rather than treating local mocked-API tests as proof of deployment.
