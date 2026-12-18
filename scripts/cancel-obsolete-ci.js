const activeStatuses = new Set([
	'requested',
	'queued',
	'pending',
	'waiting',
	'in_progress',
]);

function association(run) {
	return run.pull_requests?.length === 1 ? run.pull_requests[0] : null;
}

function matchesPullRequest(run, number, repositoryId, headRepositoryId) {
	const pull = association(run);
	return (
		pull?.number === number &&
		run.repository?.id === repositoryId &&
		run.head_repository?.id === headRepositoryId &&
		pull.base?.repo?.id === repositoryId &&
		pull.head?.repo?.id === headRepositoryId
	);
}

function checkIdentity(run) {
	for (const key of ['id', 'workflow_id', 'run_number', 'run_attempt']) {
		if (!Number.isSafeInteger(run[key]) || run[key] < 1)
			throw new Error(`Invalid workflow run ${key}.`);
	}
	if (!/^[a-f\d]{40}$/i.test(run.head_sha))
		throw new Error('Invalid workflow run head SHA.');
}

export async function cancelObsoleteCi({ github, context, log }) {
	if (
		context.eventName !== 'workflow_run' ||
		context.payload.action !== 'requested'
	)
		throw new Error('Cleanup requires a requested workflow_run event.');
	const result = { requested: [], retained: [] };
	const retain = (id, reason) => {
		result.retained.push({ id, reason });
		log(`Retaining run ${id}: ${reason}.`);
	};
	const { owner, repo } = context.repo;
	const repositoryId = context.payload.repository.id;
	const runId = context.payload.workflow_run.id;
	if (!Number.isSafeInteger(repositoryId) || !Number.isSafeInteger(runId))
		throw new Error('Invalid cleanup event identity.');
	const { data: workflow } = await github.rest.actions.getWorkflow({
		owner,
		repo,
		workflow_id: 'ci.yml',
	});
	const getRun = async (id) => {
		const { data } = await github.rest.actions.getWorkflowRun({
			owner,
			repo,
			run_id: id,
		});
		checkIdentity(data);
		if (data.id !== id) throw new Error('Workflow run ID changed.');
		return data;
	};
	const trigger = await getRun(runId);
	if (
		workflow.path !== '.github/workflows/ci.yml' ||
		trigger.workflow_id !== workflow.id ||
		trigger.repository?.id !== repositoryId
	)
		throw new Error('Cleanup event does not identify this repository CI.');
	const pull = association(trigger);
	if (
		trigger.event !== 'pull_request' ||
		trigger.run_attempt !== 1 ||
		!pull
	) {
		retain(runId, 'not an unambiguous first-attempt PR run');
		return result;
	}
	const getPull = async () => {
		const { data } = await github.rest.pulls.get({
			owner,
			repo,
			pull_number: pull.number,
		});
		return data;
	};
	const current = await getPull();
	const headRepositoryId = current.head?.repo?.id;
	const isCurrent = (pr) =>
		pr.state === 'open' &&
		pr.head?.sha === trigger.head_sha &&
		pr.head?.repo?.id === headRepositoryId;
	if (
		!headRepositoryId ||
		!isCurrent(current) ||
		!matchesPullRequest(
			trigger,
			pull.number,
			repositoryId,
			headRepositoryId,
		)
	) {
		retain(runId, 'trigger no longer matches the current PR head');
		return result;
	}
	const runs = new Map();
	for (const status of activeStatuses) {
		const page = await github.paginate(
			github.rest.actions.listWorkflowRuns,
			{
				owner,
				repo,
				workflow_id: workflow.id,
				per_page: 100,
				status,
			},
		);
		for (const run of page) runs.set(run.id, run);
	}
	for (const candidate of runs.values()) {
		if (
			candidate.id === runId ||
			candidate.event !== 'pull_request' ||
			!activeStatuses.has(candidate.status)
		)
			continue;
		checkIdentity(candidate);
		const inScope = (run) =>
			run.workflow_id === workflow.id &&
			run.event === 'pull_request' &&
			run.run_number < trigger.run_number &&
			run.run_attempt === 1 &&
			run.head_sha !== trigger.head_sha &&
			activeStatuses.has(run.status) &&
			matchesPullRequest(
				run,
				pull.number,
				repositoryId,
				headRepositoryId,
			);
		if (!inScope(candidate)) {
			retain(candidate.id, 'not a proven older first attempt of this PR');
			continue;
		}
		// PR head SHAs identify ancestry; workflow_run's github.sha is the default branch.
		const { data: comparison } =
			await github.rest.repos.compareCommitsWithBasehead({
				owner,
				repo,
				basehead: `${candidate.head_sha}...${trigger.head_sha}`,
			});
		if (
			comparison.status !== 'ahead' ||
			comparison.merge_base_commit?.sha !== candidate.head_sha
		) {
			retain(candidate.id, 'ancestry is not proven');
			continue;
		}
		if (!isCurrent(await getPull())) {
			retain(candidate.id, 'PR changed during cleanup');
			break;
		}
		const latest = await getRun(candidate.id);
		if (
			latest.head_sha !== candidate.head_sha ||
			latest.run_number !== candidate.run_number
		)
			throw new Error(
				'Workflow run identity changed before cancellation.',
			);
		if (!inScope(latest)) {
			retain(
				candidate.id,
				'run completed, changed scope, or was retried',
			);
			continue;
		}
		try {
			const response = await github.rest.actions.cancelWorkflowRun({
				owner,
				repo,
				run_id: candidate.id,
			});
			if (response.status !== 202)
				throw new Error('Cancellation was not accepted.');
		} catch (error) {
			if (error.status !== 409) throw error;
			const after = await getRun(candidate.id);
			if (after.status !== 'completed') throw error;
			retain(candidate.id, 'run completed before cancellation');
			continue;
		}
		result.requested.push(candidate.id);
		log(`Cancellation requested for obsolete CI run ${candidate.id}.`);
	}
	log(
		`Cleanup finished: ${result.requested.length} cancellation requests accepted.`,
	);
	return result;
}
