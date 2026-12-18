import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { cancelObsoleteCi } from '../scripts/cancel-obsolete-ci.js';

const owner = 'aarongustafson';
const repo = 'form-required-if';
const oldSha = 'a'.repeat(40);
const currentSha = 'b'.repeat(40);
const nextSha = 'c'.repeat(40);

function run(id, sha, changes = {}) {
	return {
		id,
		run_number: id,
		run_attempt: 1,
		workflow_id: 100,
		event: 'pull_request',
		status: 'in_progress',
		head_sha: sha,
		repository: { id: 1 },
		head_repository: { id: 2 },
		pull_requests: [
			{
				number: 36,
				base: { repo: { id: 1 } },
				head: { repo: { id: 2 } },
			},
		],
		...changes,
	};
}

function fixture() {
	const old = run(10, oldSha);
	const trigger = run(20, currentSha);
	const pull = {
		state: 'open',
		head: { sha: currentSha, repo: { id: 2 } },
	};
	const context = {
		eventName: 'workflow_run',
		repo: { owner, repo },
		sha: nextSha,
		payload: {
			action: 'requested',
			repository: { id: 1 },
			workflow_run: { id: trigger.id },
		},
	};
	const github = {
		paginate: vi.fn().mockResolvedValue([old, trigger]),
		rest: {
			actions: {
				getWorkflow: vi.fn().mockResolvedValue({
					data: { id: 100, path: '.github/workflows/ci.yml' },
				}),
				getWorkflowRun: vi.fn().mockImplementation(({ run_id }) =>
					Promise.resolve({
						data: run_id === trigger.id ? trigger : old,
					}),
				),
				listWorkflowRuns: vi.fn(),
				cancelWorkflowRun: vi.fn().mockResolvedValue({ status: 202 }),
			},
			pulls: { get: vi.fn().mockResolvedValue({ data: pull }) },
			repos: {
				compareCommitsWithBasehead: vi.fn().mockResolvedValue({
					data: {
						status: 'ahead',
						merge_base_commit: { sha: oldSha },
					},
				}),
			},
		},
	};
	return { github, context, log: vi.fn(), old, trigger, pull };
}

it('requests cancellation only for an older ancestor run of this PR and workflow', async () => {
	const f = fixture();
	const result = await cancelObsoleteCi(f);
	expect(result.requested).toEqual([10]);
	expect(
		f.github.rest.actions.cancelWorkflowRun,
	).toHaveBeenCalledExactlyOnceWith({ owner, repo, run_id: 10 });
	expect(f.github.rest.repos.compareCommitsWithBasehead).toHaveBeenCalledWith(
		{ owner, repo, basehead: `${oldSha}...${currentSha}` },
	);
	expect(f.github.paginate).toHaveBeenCalledWith(
		f.github.rest.actions.listWorkflowRuns,
		{ owner, repo, workflow_id: 100, per_page: 100, status: 'queued' },
	);
	expect(f.github.paginate).toHaveBeenCalledTimes(5);
});

it('does not let a delayed older-revision controller cancel the current revision', async () => {
	const f = fixture();
	f.trigger.head_sha = oldSha;
	f.github.paginate.mockResolvedValue([run(10, currentSha)]);
	await cancelObsoleteCi(f);
	expect(f.github.rest.actions.cancelWorkflowRun).not.toHaveBeenCalled();
	expect(
		f.github.rest.repos.compareCommitsWithBasehead,
	).not.toHaveBeenCalled();
	expect(f.log).toHaveBeenCalledWith(
		expect.stringContaining('current PR head'),
	);
});

it.each([
	['later run number', { run_number: 21 }],
	['other workflow', { workflow_id: 101 }],
	['push event', { event: 'push' }],
	['completed run', { status: 'completed' }],
	['explicit retry', { run_attempt: 2 }],
	['same head', { head_sha: currentSha }],
	['missing PR association', { pull_requests: [] }],
	['different head repository', { head_repository: { id: 3 } }],
	[
		'different PR',
		{
			pull_requests: [
				{
					number: 37,
					base: { repo: { id: 1 } },
					head: { repo: { id: 2 } },
				},
			],
		},
	],
	[
		'ambiguous multiple PRs',
		{ pull_requests: [{ number: 36 }, { number: 37 }] },
	],
])('retains a candidate with %s', async (_name, changes) => {
	const f = fixture();
	Object.assign(f.old, changes);
	const result = await cancelObsoleteCi(f);
	expect(result.requested).toEqual([]);
	expect(f.github.rest.actions.cancelWorkflowRun).not.toHaveBeenCalled();
});

it.each(['behind', 'diverged', 'identical'])(
	'retains commits when comparison reports %s rather than ancestry',
	async (status) => {
		const f = fixture();
		f.github.rest.repos.compareCommitsWithBasehead.mockResolvedValue({
			data: { status, merge_base_commit: { sha: oldSha } },
		});
		await cancelObsoleteCi(f);
		expect(f.github.rest.actions.cancelWorkflowRun).not.toHaveBeenCalled();
	},
);

it('stops cancelling if the PR head changes after comparison', async () => {
	const f = fixture();
	f.github.rest.pulls.get
		.mockResolvedValueOnce({ data: f.pull })
		.mockResolvedValue({
			data: { ...f.pull, head: { ...f.pull.head, sha: nextSha } },
		});
	await cancelObsoleteCi(f);
	expect(f.github.rest.actions.cancelWorkflowRun).not.toHaveBeenCalled();
	expect(f.log).toHaveBeenCalledWith(expect.stringContaining('PR changed'));
});

it('rechecks the candidate attempt before requesting cancellation', async () => {
	const f = fixture();
	f.github.rest.actions.getWorkflowRun.mockImplementation(({ run_id }) =>
		Promise.resolve({
			data: run_id === 20 ? f.trigger : { ...f.old, run_attempt: 2 },
		}),
	);
	await cancelObsoleteCi(f);
	expect(f.github.rest.actions.cancelWorkflowRun).not.toHaveBeenCalled();
});

it('uses all paginated results, not just the first page', async () => {
	const f = fixture();
	f.github.paginate.mockResolvedValue([
		...Array.from({ length: 100 }, (_, i) =>
			run(100 + i, oldSha, { status: 'completed' }),
		),
		f.old,
	]);
	const result = await cancelObsoleteCi(f);
	expect(result.requested).toEqual([10]);
});

it.each(['get', 'compare'])(
	'surfaces a %s API failure without cancelling',
	async (operation) => {
		const f = fixture();
		const failure = Object.assign(new Error('API unavailable'), {
			status: 403,
		});
		const method =
			operation === 'get'
				? f.github.rest.pulls.get
				: f.github.rest.repos.compareCommitsWithBasehead;
		method.mockRejectedValue(failure);
		await expect(cancelObsoleteCi(f)).rejects.toBe(failure);
		expect(f.github.rest.actions.cancelWorkflowRun).not.toHaveBeenCalled();
	},
);

it('reports a completed-run cancellation conflict without claiming acceptance', async () => {
	const f = fixture();
	f.github.rest.actions.cancelWorkflowRun.mockRejectedValue(
		Object.assign(new Error('Conflict'), { status: 409 }),
	);
	f.github.rest.actions.getWorkflowRun
		.mockResolvedValueOnce({ data: f.trigger })
		.mockResolvedValueOnce({ data: f.old })
		.mockResolvedValueOnce({ data: { ...f.old, status: 'completed' } });
	const result = await cancelObsoleteCi(f);
	expect(result.requested).toEqual([]);
	expect(f.log).toHaveBeenCalledWith(expect.stringContaining('completed'));
});

function expectCleanupPolicy(workflow, verification) {
	expect(workflow).toContain(
		'    workflow_run:\n        workflows: [CI]\n        types: [requested]',
	);
	expect(workflow).toMatch(/^permissions: \{\}$/m);
	expect(workflow).toMatch(
		/^ {8}permissions:\n {12}contents: read\n {12}actions: write\n {12}pull-requests: read$/m,
	);
	const steps = workflow.split(/(?=^ {12}- )/m);
	const checkout = steps.find((step) =>
		/^ {12}- uses: actions\/checkout@d23441a48e516b6c34aea4fa41551a30e30af803(?: #.*)?$/m.test(
			step,
		),
	);
	expect(checkout).toBeDefined();
	const checkoutInputs = checkout.match(/^ {14}with:\n(?: {18}.*\n)*/m)?.[0];
	expect(checkoutInputs).toBeDefined();
	expect(checkoutInputs).toMatch(/^ {18}ref: \$\{\{ github\.sha \}\}$/m);
	expect(checkoutInputs).toMatch(/^ {18}persist-credentials: false$/m);
	const action = steps.find((step) =>
		/^ {12}- uses: actions\/github-script@ed597411d8f924073f98dfc5c65a23a2325f34cd(?: #.*)?$/m.test(
			step,
		),
	);
	expect(action).toBeDefined();
	const inputs = action.match(/^ {14}with:\n(?: {18,}.*\n)*/m)?.[0];
	expect(inputs).toBeDefined();
	const script = inputs.match(/^ {18}script: \|\n(?: {22,}.*\n)*/m)?.[0];
	expect(script).toBeDefined();
	expect(script).toMatch(
		/const \{ cancelObsoleteCi \} = await import\(\s*`\$\{process\.env\.GITHUB_WORKSPACE\}\/scripts\/cancel-obsolete-ci\.js`\s*\);/,
	);
	expect(script).toMatch(
		/^ {22}await cancelObsoleteCi\(\{ github, context, log: core\.info \}\);$/m,
	);
	expect(workflow).not.toMatch(
		/pull_request_target:|download-artifact|cache@|npm ci/,
	);
	expect(verification).not.toMatch(
		/actions:\s*write\b|permissions:\s*["']?write-all\b|pull_request_target:/,
	);
}

function cleanupWorkflow() {
	return readFileSync(
		'.github/workflows/cancel-obsolete-ci.yml',
		'utf8',
	).replace(/\r\n/g, '\n');
}

it('confines write permission and execution to the trusted cleanup workflow', () => {
	expectCleanupPolicy(
		cleanupWorkflow(),
		readFileSync('.github/workflows/ci.yml', 'utf8'),
	);
});

it.each(['ref: ${{ github.sha }}', 'persist-credentials: false'])(
	'rejects checkout protection displaced to another step: %s',
	(setting) => {
		const workflow = cleanupWorkflow()
			.replace(`                  ${setting}\n`, '')
			.concat(
				`            - name: Unrelated step\n              run: echo harmless\n              with:\n                  ${setting}\n`,
			);
		expect(() =>
			expectCleanupPolicy(
				workflow,
				readFileSync('.github/workflows/ci.yml', 'utf8'),
			),
		).toThrow();
	},
);

it.each(['import', 'call', 'script block'])(
	'rejects a cleanup action missing its controller %s',
	(missing) => {
		const original = cleanupWorkflow();
		const script = original.slice(
			original.indexOf('                  script: |'),
		);
		const workflow =
			missing === 'import'
				? original.replace(
						/const \{ cancelObsoleteCi \} = await import\([\s\S]*?\);/,
						'const cancelObsoleteCi = async () => {};',
					)
				: missing === 'call'
					? original.replace(
							'await cancelObsoleteCi({ github, context, log: core.info });',
							'core.info("No cleanup");',
						)
					: original.replace(
							script,
							'                  script: core.info("No cleanup");\n',
						) +
						'            - name: Unrelated step\n              run: |\n' +
						script;
		expect(() =>
			expectCleanupPolicy(
				workflow,
				readFileSync('.github/workflows/ci.yml', 'utf8'),
			),
		).toThrow();
	},
);

it.each(['workflow', 'job'])(
	'rejects verification write-all permission at %s scope',
	(scope) => {
		const original = readFileSync(
			'.github/workflows/ci.yml',
			'utf8',
		).replace(/\r\n/g, '\n');
		const verification =
			scope === 'workflow'
				? original.replace(
						/^permissions:\n(?:[ \t].*\n|\n)*/m,
						'permissions: write-all\n',
					)
				: original.replace(
						'    test:\n',
						'    test:\n        permissions: write-all\n',
					);
		expect(verification).not.toBe(original);
		expect(() =>
			expectCleanupPolicy(cleanupWorkflow(), verification),
		).toThrow();
	},
);
