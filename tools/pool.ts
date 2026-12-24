// Runs independent measurement jobs side by side, one process each.
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';

export const jobId = process.env.TOOL_JOB === undefined ? null : Number(process.env.TOOL_JOB);

export async function pool(file: string, jobs: number[], args: string[] = [], quiet = false) {
  const queue = [...jobs], results: string[] = [];
  const worker = async () => {
    for (let j = queue.shift(); j !== undefined; j = queue.shift()) {
      const n = j;
      await new Promise<void>((done) => {
        let out = '';
        const c = spawn(process.execPath, ['--import', 'tsx', file, ...args], { env: { ...process.env, TOOL_JOB: String(n) } });
        c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d));
        c.on('close', () => { results[n] = out; done(); });
      });
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, worker));
  if (!quiet) process.stdout.write(results.filter(Boolean).join('')); return results;
}
