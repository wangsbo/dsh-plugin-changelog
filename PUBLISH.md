# 发布与收录清单（dsh-plugin-changelog）

本文件记录发布到 npm 与各 DSH 插件市场的步骤，不随 npm 包发布。

## 发布结果（2026-12-30）

- GitHub 仓库：<https://github.com/wangsbo/dsh-plugin-changelog>（GitHub 用户名已从 `wang719889578` 改为 `wangsbo`；topics：`dsh-plugin`、`deepseek-harness`、`dsh`、`changelog`、`plugin-manager`）。
- npm：`dsh-plugin-changelog@0.1.0` — <https://www.npmjs.com/package/dsh-plugin-changelog>（13 个文件，148.5 kB；maintainer `wangsibo`；repository 指向 `wangsbo/dsh-plugin-changelog`）。
- dsh.so：检查器全部通过（解析仓库、拉取文件、格式校验、`plugin.schema.json`、安全扫描无阻断级发现），已点「提交到 dsh.so」并显示「✓ 提交成功」，进入待审队列。
- dshopen.org：已提交收录申请 Issue #1428 — <https://github.com/polang233/dsh-plugin-index/issues/1428>。
- 本地校验：`dsh-standards@1.7.0` ENTRY 静态检查 blocking 0 / hygiene 0（DSH-ENTRY recognized）；DeepSeek Harness 0.4.0-rc.2 Windows 桌面版实机页面验证通过。
- 发布后已清理临时凭据：npm 发布的 granular access token 已通过 registry API 撤销（token 列表为空）；GitHub device-flow token、npm 登录会话 token 与临时配置文件已从本机删除。

## 历史记录：发布前状态（2026-12-30）

- 包名 `dsh-plugin-changelog@0.1.0`，npm 上可用（检查时返回 404）。
- 本地已重新安装并启用（`link:` 指向本目录）；`pnpm pack` 内容已核对；`dsh-standards@1.7.0 --scope entry --entry-claim static --no-exec --host-version 0.4.0-rc.2`：blocking 0、hygiene 0、DSH-ENTRY recognized。
- 发布前 npm 与 GitHub 均未登录（本机没有 npm token、git credential helper 与 gh）。
## 步骤记录（已执行）：1. GitHub 建仓库并推送

在 GitHub 新建公开空仓库 `dsh-plugin-changelog`（不要勾选 README），然后：

```sh
cd "$HOME/Documents/deepseek-harness/default-workspace/dsh-plugin-changelog"
git remote add origin https://github.com/wangsbo/dsh-plugin-changelog.git
git push -u origin main
```

推送后在仓库 About 里加 topics：`dsh-plugin`、`deepseek-harness`、`dsh`、`changelog`、`plugin-manager`。
- `dsh-plugin` topic 会被 dsh.so 等目录自动抓取。
- 仓库里同时包含 `package.json` 的 `dsh` 字段、README 安装说明、MIT LICENSE，满足 dsh.so 的兼容信号。

## 步骤记录（已执行）：2. 登录 npm 并发布

本机没有全局 npm，使用 DSH 自带运行时里的 node 与 pnpm（Git Bash）：

```sh
export PATH="$HOME/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin:$PATH"
PNPM="$HOME/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/pnpm/bin/pnpm.mjs"
node "$PNPM" login --registry https://registry.npmjs.org/
cd "$HOME/Documents/deepseek-harness/default-workspace/dsh-plugin-changelog"
node "$PNPM" publish --access public --no-git-checks
```

也可以不用交互登录：在 npmjs.com → Access Tokens 生成 classic 的 Automation / Publish token，然后在同一条命令前临时设置环境变量 `NPM_CONFIG_//registry.npmjs.org/:_authToken=<token>` 再发布；不要把 token 写进仓库文件。

验证已发布：

```sh
curl -s https://registry.npmjs.org/dsh-plugin-changelog | head -c 300
node "$PNPM" view dsh-plugin-changelog version
```

## 3. 提交到 dsh.so（DSH.so 插件市场 / dsh-market-next 数据源）

1. 打开 <https://www.dsh.so/submit/>（中文：<https://www.dsh.so/zh/submit/>）。
2. 粘贴 `dsh-plugin-changelog` 或 `https://github.com/wangsbo/dsh-plugin-changelog`，点「开始检查」。
3. 检查器会拉取已发布 tarball，校验格式、做安全扫描，并生成条目；通过后点「提交到 dsh.so」。
4. 条目以 Declared 兼容性收录；等 dsh.so 在 0.4.0-rc.2 实测通过后才可能变成 Verified。

接受标准对照：

- DSH 兼容信号：`package.json` 有 `dsh.bundle.patch` 与 `dsh.client`；仓库有 `dsh-plugin` topic。
- README 有安装说明；MIT LICENSE；插件 id `dsh-plugin-changelog` 符合 `^[a-z0-9]+(-[a-z0-9]+)*$`。
- 源码可扫描（index.js 约 26 KB，client.js 约 33 KB），无硬编码密钥、无数据外传、无破坏性操作。
- 复现 `pnpm pack` 的 tarball 15 个文件（不含测试或本地 profile）。

## 4. 提交到 dshopen.org（开放插件市场）

填收录申请：<https://github.com/polang233/dsh-plugin-index/issues/new?template=plugin-add.yml>

需要的信息：

- 插件名：`dsh-plugin-changelog`（插件更新日志）
- 仓库：`https://github.com/wangsbo/dsh-plugin-changelog`
- npm：`https://www.npmjs.com/package/dsh-plugin-changelog`
- 许可证：MIT
- 图标：仓库 `icon.svg`
- 简介：在插件详情页查看已安装插件的更新日志，有可用新版本时显示版本区间内的全部变更。

## 5. 后续发版

```sh
# 修改代码与 CHANGELOG.md，更新 package.json 的 version（遵循 semver）
git add -A && git commit -m "chore: release vX.Y.Z" && git push
node "$PNPM" publish --access public --no-git-checks
# 已收录后：dsh.so / dshopen.org 会从 npm 与仓库同步新版本，无需重复提交
```

## 6. 一键脚本（登录之后）

登录完 npm 并建好 GitHub 仓库后，也可以直接让我代跑 push 与 publish。
## 0.1.1 与免重复授权的发布流程（2026-12-30）

- `dsh-plugin-changelog@0.1.1`（多镜像 + 并发竞速）已发布到 npm 并上线；GitHub main 已推送 0.1.1 提交与 workflow（不创建 `v0.1.1` tag，避免重复发布已存在的版本）。
- 长期凭据（都在 `~/.dsh/secrets/`，不在仓库内，可用环境变量覆盖）：
  - `github-push.token`：GitHub OAuth 推送令牌（仅 public_repo 权限，可随时在 GitHub Settings → Applications 撤销），`GITHUB_TOKEN` 可覆盖。
  - `npm-publish.token`：仅限 `dsh-plugin-changelog` 的 npm granular access token（含 bypass 2FA；有效期至 2027-01-06；npm 公告 2027-01 起限制 bypass-2FA 令牌，之后需改用 Trusted Publishing 或重新生成令牌）。`NPM_TOKEN` 可覆盖。
  - `npm-recovery-codes.txt`：npm 账号的恢复码（用户提供，妥善保管，不要提交）。
- 发版步骤（之后不再需要 GitHub/npm 交互授权）：
  1. 修改代码与 `CHANGELOG.md`，更新 `package.json` 的 `version`；
  2. 提交所有改动；
  3. 运行 `node scripts/release.mjs`（本机可用 `$HOME/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe scripts/release.mjs`）：推送 main 与 `vX.Y.Z` tag，用 `~/.dsh/tools/npm-cli` + 保存的 npm 令牌发布，然后等待 npm 上线。
- Trusted Publishing（`workflow_dispatch` 版本 workflow 已保留）：该方案不需要 npm 令牌，但配置它需要 npm 账号支持安全密钥/手机通行密钥验证；本机电脑无法完成该验证，因此暂未启用。以后有可用设备时：npm 包设置 → Trusted Publisher 添加 GitHub Actions（owner `wangsbo`、repo `dsh-plugin-changelog`、workflow `release.yml`、Allow npm publish），再把 `.github/workflows/release.yml` 的触发改为 `push: tags: ['v*']` 即可。
