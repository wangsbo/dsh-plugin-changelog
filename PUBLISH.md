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
## 0.1.1 与自动发布流程（2026-12-30 进行中）

- `dsh-plugin-changelog@0.1.1`（多镜像 + 并发竞速）已发布到 npm；GitHub main 上的 0.1.1 提交与发布 workflow 尚未推送（当时 GitHub 经代理不可达，待网络恢复后只推 main，不创建 `v0.1.1` tag，避免重复发布已存在的 0.1.1）。
- 新增 `.github/workflows/release.yml`：推送 `v*` tag 时由 GitHub Actions 通过 npm Trusted Publishing (OIDC) 发布，不需要 npm token 或验证码。
- 新增 `scripts/release.mjs`：检查工作区干净 → 创建并推送 `v<version>` tag 与 main → 轮询 npm 直到新版本可见。从下一次发布（例如 0.1.2）起使用。
- 长期 GitHub 凭据：推送令牌保存到 `~/.dsh/secrets/github-push.token`（不在仓库内，可用 `GITHUB_TOKEN` 覆盖）。
- npm 永久方案需要：npm 账号启用 2FA（npm 现已只支持安全密钥 / 通行密钥，TOTP 已下线；没有 Google 时可在 Chrome 对话框选「使用手机、平板电脑或安全密钥」用手机扫码，或用硬件安全密钥）+ 包设置 → Trusted Publisher → GitHub Actions（owner `wangsbo`、repo `dsh-plugin-changelog`、workflow `release.yml`，勾选 Allow npm publish）。
- 在 Trusted Publishing 配好之前，临时兜底：`~/.dsh/secrets/npm-publish.token` 是仅限 `dsh-plugin-changelog` 的 granular access token（2027-01 前有效；npm 公告 2027-01 起撤销 bypass-2FA token）。不要把该文件或内容提交进仓库。
