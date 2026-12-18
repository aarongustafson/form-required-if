import { readFileSync } from 'node:fs';

export function readWorkflow() {
	return readFileSync('.github/workflows/ci.yml', 'utf8').replace(
		/\r\n/g,
		'\n',
	);
}
