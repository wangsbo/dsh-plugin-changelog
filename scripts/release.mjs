#!/usr/bin/env node
/**
 * Release the current package version:
 *   1. push main and a v<version> tag (GitHub token from $GITHUB_TOKEN or
 *      ~/.dsh/secrets/github-push.token, never written into the repository),
 *   2. publish to npm with the package-scoped token in
 *      ~/.dsh/secrets/npm-publish.token (or $NPM_TOKEN).
 *
 * Usage: node scripts/release.mjs   (commit the version and CHANGELOG bump first)
 * Optional env: NPM_CLI (path to npm-cli.js), DSH_PROFILE_DIR, RELEASE_GIT_PROXY.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'

const root = decodeURIComponent(new URL('..', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const tag = 'v' + pkg.version
const secret = name => {
  try { return readFileSync(join(homedir(), '.dsh', 'secrets', name), 'utf8').trim() } catch { return '' }
}
const git = process.platform === 'win32' && existsSync('C:/Program Files/Git/cmd/git.exe') ? 'C:/Program Files/Git/cmd/git.exe' : 'git'
const env = { ...process.env }
if (process.platform === 'win32' && git.includes('Program Files')) {
  env.PATH = 'C:/Program Files/Git/cmd;C:/Program Files/Git/mingw64/bin;C:/Program Files/Git/usr/bin;' + (env.PATH || '')
}
const run = (args, options = {}) => execFileSync(git, args, { cwd: root, env, encoding: 'utf8', stdio: options.inherit ? 'inherit' : 'pipe' })

const dirty = run(['status', '--porcelain']).trim()
if (dirty) { console.error('Working tree is not clean; commit the version and CHANGELOG changes first.\n' + dirty); process.exit(1) }

const githubToken = (process.env.GITHUB_TOKEN || '').trim() || secret('github-push.token')
if (!githubToken) { console.error('Missing GitHub token: set GITHUB_TOKEN or write ~/.dsh/secrets/github-push.token'); process.exit(1) }
const auth = 'Authorization: Basic ' + Buffer.from('x-access-token:' + githubToken).toString('base64')
const push = ['-c', 'credential.helper=', '-c', 'http.https://github.com/.extraheader=' + auth]
if (process.env.RELEASE_GIT_PROXY) push.push('-c', 'http.proxy=' + process.env.RELEASE_GIT_PROXY)

let tagged = false
try { run(['rev-parse', '-q', '--verify', 'refs/tags/' + tag]); tagged = true } catch { /* new tag */ }
if (!tagged) run(['tag', '-a', tag, '-m', 'Release ' + tag], { inherit: true })
for (const ref of ['refs/heads/main', 'refs/tags/' + tag]) {
  for (let attempt = 1; ; attempt++) {
    try { run([...push, 'push', 'origin', ref], { inherit: true }); break }
    catch (error) {
      if (attempt >= 8) { console.error('Could not push ' + ref + ' after 8 attempts: ' + error.message); process.exit(1) }
      console.error('Push failed (attempt ' + attempt + '), retrying in 3s...')
      await new Promise(resolve => setTimeout(resolve, 3000))
    }
  }
}

const npmToken = (process.env.NPM_TOKEN || '').trim() || secret('npm-publish.token')
if (!npmToken) { console.error('Missing npm token: set NPM_TOKEN or write ~/.dsh/secrets/npm-publish.token'); process.exit(1) }
const npmCli = process.env.NPM_CLI || join(homedir(), '.dsh', 'tools', 'npm-cli', 'package', 'bin', 'npm-cli.js')
if (!existsSync(npmCli)) { console.error('Missing npm CLI at ' + npmCli + '; set NPM_CLI or keep a copy in ~/.dsh/tools/npm-cli.'); process.exit(1) }
const work = mkdtempSync(join(tmpdir(), 'dsh-release-'))
const npmrc = join(work, 'npmrc')
let base = ''
try { base = readFileSync(join(process.env.DSH_PROFILE_DIR || join(homedir(), '.dsh', 'profiles', 'desktop'), '.npmrc'), 'utf8') } catch { /* no profile npmrc */ }
writeFileSync(npmrc, base + '\n//registry.npmjs.org/:_authToken=' + npmToken + '\n')
try {
  execFileSync(process.execPath, [npmCli, 'publish', '--userconfig', npmrc, '--registry', 'https://registry.npmjs.org/', '--access', 'public'], { cwd: root, env, stdio: 'inherit' })
} finally {
  rmSync(work, { recursive: true, force: true })
}

const registry = 'https://registry.npmjs.org/' + pkg.name + '/' + pkg.version
const deadline = Date.now() + 5 * 60 * 1000
while (Date.now() < deadline) {
  try { if ((await fetch(registry)).ok) { console.log('Published ' + pkg.name + '@' + pkg.version + ': https://www.npmjs.com/package/' + pkg.name + '/v/' + pkg.version); process.exit(0) } } catch { /* retry */ }
  console.log('Waiting for npm to serve ' + pkg.version + '...')
  await new Promise(resolve => setTimeout(resolve, 6000))
}
console.error('Version not visible on npm yet; check the publish output above.')
process.exit(1)
