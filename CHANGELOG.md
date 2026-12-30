# Changelog

## [0.1.1] - 2026-12-30

### 新增

- GitHub 多镜像与自动健康检测：仓库 `CHANGELOG.md` 在 jsDelivr 三个边缘节点（cdn / fastly / gcore）、`gh-proxy.com`、`ghproxy.net`、`gh.ddlc.top` 与 `raw.githubusercontent.com` 之间回退；GitHub Releases API 在 `gh-proxy.com`、`ghproxy.net`、`gh.ddlc.top` 与 `api.github.com` 之间回退。
- npm 包内文件同样在 jsDelivr 三节点、`unpkg.com`、`registry.npmmirror.com` 之间回退；npm registry 元数据保留已配置源、npmjs、npmmirror 的顺序。
- 多个源并发竞速：同一文件 / API 同时向多个镜像（按来源分组各取一个 + 按实测耗时补齐，最多 4 个）发起请求，最先成功的结果立即返回并显示；其余仍在进行的请求继续在后台完成，只记录耗时。
- 镜像健康度按真实请求结果学习：成功记录 EWMA 耗时（下次优先选用更快的源）；网络错误、超时、403/429、5xx 记为失败并进入指数冷却（30 秒起，最长 10 分钟），健康源存在时不再请求冷却中的源；成功后立即恢复。
- 文件类请求的 404 只等待 300ms 宽限期（给较慢的成功响应留机会），随后判定不存在并尝试下一个候选文件名，不等慢源。
- 每次 Changelog / Release 解析有 12–14 秒总时限，单个请求超时 1.2–9 秒；超时后返回已有结果或空，不会拖住详情页。

### 修复

- 之前仓库 CHANGELOG 只在 jsDelivr 网络失败时才尝试 gh-proxy.com，缺少其他公共镜像与 jsDelivr 备用节点；现在任一源不可用都会自动换下一个。

## [0.1.0] - 2026-12-30

### 新增

- 插件详情页底部「更新日志」区块：显示当前版本的更新内容；有可用新版本时，列出从当前版本到最新版本之间的所有版本条目，并标注版本区间。
- 插件详情页页头「更新日志」悬浮菜单：鼠标悬浮或点击按钮，在按钮上方弹出可滚动面板；支持点击固定、点击外部或按 Esc 关闭，Esc 关闭后焦点回到按钮。
- 更新日志来源：本地或 npm 包内 `CHANGELOG.md`、仓库 `CHANGELOG.md`（jsDelivr GitHub，回退 gh-proxy 与 raw）、GitHub Releases。
- 中英文界面自动选择对应语言的 changelog 文件，并提取 Release 说明中的中文 / 英文分段。
- 找不到当前版本条目时明确提示并显示最近一条记录；完全没有更新说明时显示「暂无更新日志」与仓库链接。
- 与插件管理自身的版本检查保持一致：调用 `pluginManager.listVersions()` 选择首个可安装的正式版本；超时或失败时回退到 npm registry 的最新稳定版。

### 说明

- 仅展示各版本的更新说明（changelog），不读取安装 / 升级过程的 pnpm 操作日志。
- Host 内存缓存 10 分钟；不写入插件、不触发安装或更新。