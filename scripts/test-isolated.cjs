import('node:child_process').then(({ spawnSync }) => {
    const env = { PATH: process.env.PATH, NODE_ENV: 'test' };
    if (process.env.TMPDIR) env.TMPDIR = process.env.TMPDIR;
    if (process.env.TEMP) env.TEMP = process.env.TEMP;
    if (process.env.TMP) env.TMP = process.env.TMP;

    const result = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', ...process.argv.slice(2)], {
        env,
        stdio: 'inherit',
    });
    if (result.error) console.error('Unable to start isolated tests:', result.error.message);
    process.exitCode = result.status ?? 1;
}).catch(() => { process.exitCode = 1; });