#!/usr/bin/env node
/**
 * Release a version: push main and the v<version> tag. The tag starts
 * .github/workflows/release.yml, which publishes to npm through Trusted
 * Publishing (OIDC) - no npm token or one-time password is involved.
 *
 * Usage: node scripts/release.mjs
 * GitHub push token: $GITHUB_TOKEN, or ~/.dsh/secrets/github-push.token
 * (or $DSH_GITHUB_TOKEN_FILE). The token is never written into the repository.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const tag = 'v' + pkg.version
const git = process.platform === 'win32' && existsSync('C:/Program Files/Git/cmd/git.exe') ? 'C:/Program Files/Git/cmd/git.exe' : 'git'
const env = { ...process.env }
if (process.platform === 'win32' && git.includes('Program Files')) {
  env.PATH = 'C:/Program Files/Git/cmd;C:/Program Files/Git/mingw64/bin;C:/Program Files/Git/usr/bin;' + (env.PATH || '')
}

function run(args, options = {}) {
  return execFileSync(git, args, { cwd: root, env, encoding: 'utf8', stdio: options.inherit ? 'inherit' : 'pipe' })
}

const dirty = run(['status', '--porcelain']).trim()
if (dirty) {
  console.error('Working tree is not clean; commit the version and CHANGELOG changes first.\n' + dirty)
  process.exit(1)
}
const token = (process.env.GITHUB_TOKEN || '').trim() || (() => {
  const file = process.env.DSH_GITHUB_TOKEN_FILE || join(homedir(), '.dsh', 'secrets', 'github-push.token')
  try { return readFileSync(file, 'utf8').trim() } catch { return '' }
})()
if (!token) {
  console.error('No GitHub token. Put a fine-grained token with Contents: read/write for this repository in ~/.dsh/secrets/github-push.token, or set GITHUB_TOKEN.')
  process.exit(1)
}
const auth = 'Authorization: Basic ' + Buffer.from('x-access-token:' + token).toString('base64')
const push = ['-c', 'credential.helper=', '-c', 'http.https://github.com/.extraheader=' + auth]

let tagged = false
try { run(['rev-parse', '-q', '--verify', 'refs/tags/' + tag]); tagged = true } catch { /* tag not created yet */ }
if (!tagged) run(['tag', '-a', tag, '-m', 'Release ' + tag], { inherit: true })

for (const ref of ['refs/heads/main', 'refs/tags/' + tag]) {
  let pushed = false
  for (let attempt = 1; attempt <= 8 && !pushed; attempt++) {
    try {
      run([...push, 'push', 'origin', ref], { inherit: true })
      pushed = true
    } catch {
      if (attempt === 8) { console.error('Could not push ' + ref + ' after 8 attempts.'); process.exit(1) }
      console.error('Push failed (attempt ' + attempt + '), retrying in 3s...')
      await new Promise(resolve => setTimeout(resolve, 3000))
    }
  }
}

console.log('\nPushed ' + tag + '. GitHub Actions is publishing ' + pkg.name + '@' + pkg.version + ' to npm via Trusted Publishing.')
console.log('Workflow: https://github.com/' + pkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, '').replace('https://github.com/', '') + '/actions/workflows/release.yml')
const registry = 'https://registry.npmjs.org/' + pkg.name + '/' + pkg.version
const deadline = Date.now() + 5 * 60 * 1000
while (Date.now() < deadline) {
  try {
    const res = await fetch(registry)
    if (res.ok) { console.log('npm is serving ' + pkg.name + '@' + pkg.version + ': https://www.npmjs.com/package/' + pkg.name + '/v/' + pkg.version); process.exit(0) }
  } catch { /* retry */ }
  console.log('Waiting for npm to serve ' + pkg.version + '...')
  await new Promise(resolve => setTimeout(resolve, 6000))
}
console.error('Version not visible on npm yet; check the Actions run above.')
process.exit(1)
