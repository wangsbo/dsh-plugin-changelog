# 插件更新日志（dsh-plugin-changelog）

一个 DeepSeek Harness 社区插件：在「插件」页打开任意已安装插件的详情页，就能看到它每次更新改了什么，不用再翻仓库。

## 界面预览

**页头「更新日志」悬浮菜单**：鼠标悬浮或点击按钮，在按钮上方弹出可滚动的更新日志，显示从当前版本到最新版本的变更。

![更新日志悬浮菜单](docs/screenshots/hover-menu.png)

**详情页底部「更新日志」区块**：打开插件详情页自动展示当前版本的更新内容；找不到当前版本条目时明确提示并显示最近一条记录。

![详情页更新日志区块](docs/screenshots/section.png)

## 功能

- **更新日志区块**：插件详情页底部新增「更新日志」区块，显示当前版本的更新内容；插件有可用新版本时，显示从当前版本到最新版本之间的所有版本变更（例如 v1.0.8 → v1.0.10 会同时列出 1.0.10 与 1.0.9）。
- **悬浮菜单**：插件详情页头部（停用 / 卸载按钮旁）新增「更新日志」按钮；鼠标悬浮或点击会在按钮上方弹出可滚动的更新日志面板，阅读时可移入面板继续滚动；按 Esc 或点击外部关闭，Esc 关闭后焦点回到按钮。
- **多来源自动读取**：依次尝试已安装包或 npm 包内的 `CHANGELOG.md`、GitHub 仓库的 `CHANGELOG.md`（jsDelivr GitHub，回退 gh-proxy 与 raw）、GitHub Releases；中英文界面优先选对应语言的 changelog 文件，Release 说明中的中英文分段会被自动提取。
- **找不到时明确说明**：插件没有提供更新日志，或还没有收录当前版本的条目时，显示提示并给出 GitHub 仓库 / npm 页面链接；不会拿别的版本冒充当前版本。
- 全部界面文案跟随 DSH 语言（中文 / English），样式使用 DSH 主题 token，自动适配亮色与暗色主题；内容只按纯文本与常见 Markdown 渲染，不执行远端 HTML。

## 入口在哪里

插件管理（左侧「插件」）→ 已安装 → 打开任意插件的详情页：

1. 页头操作按钮区：**更新日志** 按钮（悬浮或点击打开悬浮菜单）。
2. 详情页底部：**更新日志** 区块（自动展示，无需点击）。

## 安装

### 应用内安装（推荐）

插件 → 添加插件 → 输入 `dsh-plugin-changelog`（或选择本地目录）。

### 命令行

```sh
dsh plugin --profile web add dsh-plugin-changelog
```

桌面版有自己的 profile，请在应用内「插件 → 添加插件」安装，或用 `--profile desktop`。

## 兼容性

- `engines.dsh: ^0.4.0-rc.2`；在 DeepSeek Harness 0.4.0-rc.2（Windows 桌面版）上实测通过。
- 只使用公开扩展点 `plugins.detail.section` 与 `plugins.detail.actions`，不替换任何内置模块。

## 权限与数据

- 声明能力：`fs:read`（读取已安装包目录与 profile 的 `.npmrc`）、`network:egress`（读取 npm registry / CDN / GitHub）、`network:ingress`（提供同源 `/api/dsh-plugin-changelog/notes` 路由）。
- 只读取公开信息：已安装包目录中的 changelog 文件、npm registry / npm 文件 CDN（jsDelivr 三节点、unpkg、npmmirror）、GitHub raw / jsDelivr GitHub 与 GitHub Releases API。GitHub 请求在多个公共镜像间自动回退：仓库 CHANGELOG 尝试 jsDelivr（cdn / fastly / gcore GitHub）、`gh-proxy.com`、`ghproxy.net`、`gh.ddlc.top` 与 `raw.githubusercontent.com`；Releases API 尝试 `gh-proxy.com`、`ghproxy.net`、`gh.ddlc.top` 与 `api.github.com`。多个源会并发竞速：同一文件 / API 同时向多个镜像发起请求，最先成功的结果直接展示，其余请求继续在后台完成并记录耗时；成功按 EWMA 耗时择优，失败源 30 秒起指数冷却至最多 10 分钟。没有独立的后台主动探测。
- 不会读取或发送任何令牌、Cookie 或配置中的密钥；不会修改插件、不会触发安装或更新。
- 路由要求已认证的同源请求；Host 内存缓存 10 分钟，重新打开同一插件详情页不会重复请求。
- 本插件展示的是插件**各版本的更新说明（changelog）**，不是插件安装/升级过程的 pnpm 操作日志（那些日志仍保存在 `~/.dsh/profiles/<profile>/.plugin-manager/logs/operation-*/pnpm.log`）。
- “有新版本”与插件管理自己的版本检查保持一致：调用 `pluginManager.listVersions()` 选择首个“声明了 bundle、兼容当前 DSH、非预发布且未废弃”的版本；检查超时（3 秒）或失败时回退到 npm registry 中比当前版本更高的最新稳定版。

## 已知限制

- 没有公开 changelog / Release 说明、也没有在仓库里提交 `CHANGELOG.md` 的插件无法生成更新内容；自建私有 npm 源中不存在的包只会显示本地 changelog。
- 通过 npm 读取的未来版本 `CHANGELOG.md` 以 registry 上已发布的 tarball 为准；仓库里的 `CHANGELOG.md` 可能领先或落后于 npm 版本。
- 完全空结果的插件（如没有 changelog 的 `dsh-update-changelog`）在慢网络下可能需要数秒才能返回「暂无更新日志」。
- 中英文界面均使用同一套界面字典；其他 DSH 语言回退为英文。

## 许可证

MIT