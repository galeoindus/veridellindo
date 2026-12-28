import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('the project and GitHub Actions stay on maintained Node.js releases', async () => {
  const pkg = JSON.parse(await read('package.json'));
  const lock = JSON.parse(await read('package-lock.json'));
  assert.equal(pkg.engines.node, '^22.22.2 || ^24.15.0 || >=26.0.0');
  assert.equal(lock.packages[''].engines.node, pkg.engines.node);

  const workflows = await readdir(new URL('../.github/workflows/', import.meta.url));
  const configured = await Promise.all(workflows
    .filter((name) => name.endsWith('.yml') || name.endsWith('.yaml'))
    .map((name) => read('.github/workflows/' + name)));
  for (const content of configured) {
    assert.doesNotMatch(content, /node-version:\s*['"]?20['"]?/,
      'no workflow should install an end-of-life Node 20 runtime');
  }
  /* Every workflow that installs a Node toolchain pins the current LTS.
   * `release.yml` does set one up (the index job, which runs the release
   * scripts), so it is pinned here too — the list used to leave it out with a
   * comment saying it never installed Node, which stopped being true. */
  for (const name of ['ci.yml', 'version.yml', 'scheduled-health.yml', 'indexnow.yml', 'release.yml']) {
    assert.match(await read('.github/workflows/' + name), /node-version:\s*['"]26['"]/, name + ' uses current Node LTS');
  }
});

test('Dependabot can propose major jsdom updates and CodeQL covers JS/TS and Python', async () => {
  const dependabot = await read('.github/dependabot.yml');
  assert.match(dependabot, /package-ecosystem: "npm"/);
  assert.match(dependabot, /package-ecosystem: "github-actions"/);
  assert.doesNotMatch(dependabot, /dependency-name:\s*"jsdom"[\s\S]*?semver-major/);

  const codeql = await read('.github/workflows/codeql.yml');
  assert.match(codeql, /languages: \$\{\{ matrix\.language \}\}/);
  assert.match(codeql, /language: \[javascript-typescript, python\]/);
  assert.match(codeql, /security-events: write/);
  assert.match(codeql, /github\/codeql-action\/init@v4/);
  assert.match(codeql, /github\/codeql-action\/analyze@v4/);
});
