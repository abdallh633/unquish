// `npm run fixtures`: makes .venv/ with the pinned packages when needed, then runs generate.py.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const windows = process.platform === 'win32';
const python = windows ? '.venv/Scripts/python.exe' : '.venv/bin/python';

function run(command, args) {
  const { status, error } = spawnSync(command, args, { stdio: 'inherit' });
  if (error) console.error(`Could not start ${command}: ${error.message}`);
  if (status !== 0) process.exit(status ?? 1);
}

if (!existsSync(python)) {
  if (windows) run('py', ['-3.12', '-m', 'venv', '.venv']);
  else run('python3', ['-m', 'venv', '.venv']);
}
run(python, [
  ...['-m', 'pip', 'install', '--quiet', '--disable-pip-version-check'],
  ...['-r', 'tools/fixtures/requirements.txt'],
]);
run(python, ['tools/fixtures/generate.py', ...process.argv.slice(2)]);
