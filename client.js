window.__ModuleLoader__.load({
  id: 'dsh-plugin-changelog',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement

    const PKG_ID = 'dsh-plugin-changelog'
    const NS = 'dshPluginChangelog'
    const NOTES_PATH = '/api/dsh-plugin-changelog/notes'

    const DICT = {
      zh: {
        sectionTitle: '更新日志',
        actionLabel: '更新日志',
        loading: '正在读取更新日志…',
        retry: '重试',
        errorTitle: '读取更新日志失败',
        errorHint: '暂时无法获取该插件的更新日志，请检查网络后重试。',
        emptyTitle: '暂无更新日志',
        emptyHint: '该插件没有提供更新日志，或还没有收录当前版本 v{version} 的更新说明。',
        emptyHintNoRepo: '该插件没有提供更新日志，也没有找到它的仓库地址。',
        fallbackNote: '没有找到当前版本 v{version} 的单独条目，以下显示最近的一条记录 v{shown}。',
        updateLead: '从 v{from} 更新到 v{to} 的变更',
        newerBadge: '有新版本',
        sourceLocal: '本地 CHANGELOG',
        sourceNpm: 'npm 包内 CHANGELOG',
        sourceRepo: '仓库 CHANGELOG',
        sourceReleases: 'GitHub Releases',
        sourceMixed: 'CHANGELOG 与 GitHub Releases',
        sourceNone: '暂无来源',
        fromSource: '内容来自 {source}',
        viewOnGithub: '在 GitHub 查看 ↗',
        viewFullChangelog: '查看完整 CHANGELOG ↗',
        openSource: '查看来源 ↗',
        published: '发布于 {date}',
        close: '关闭',
        dialogLabel: '插件更新日志',
      },
      en: {
        sectionTitle: 'Changelog',
        actionLabel: 'Changelog',
        loading: 'Loading changelog…',
        retry: 'Retry',
        errorTitle: 'Could not load the changelog',
        errorHint: 'The changelog could not be loaded. Check your network and try again.',
        emptyTitle: 'No changelog available',
        emptyHint: 'This plugin provides no changelog, or has not recorded notes for v{version} yet.',
        emptyHintNoRepo: 'This plugin provides no changelog, and no repository URL was found.',
        fallbackNote: 'No entry for v{version} was found; showing the most recent entry, v{shown}.',
        updateLead: 'Changes from v{from} to v{to}',
        newerBadge: 'Update available',
        sourceLocal: 'local CHANGELOG',
        sourceNpm: 'npm package CHANGELOG',
        sourceRepo: 'repository CHANGELOG',
        sourceReleases: 'GitHub Releases',
        sourceMixed: 'CHANGELOG and GitHub Releases',
        sourceNone: 'no source',
        fromSource: 'Notes from {source}',
        viewOnGithub: 'View on GitHub ↗',
        viewFullChangelog: 'View full CHANGELOG ↗',
        openSource: 'Open source ↗',
        published: 'Published {date}',
        close: 'Close',
        dialogLabel: 'Plugin changelog',
      },
    }

    const CSS = [
      '.dpc-section{width:100%;min-width:0;margin-top:32px;padding-top:32px;border-top:0.5px solid var(--dsw-alias-border-l3);color:var(--dsw-alias-label-primary);font-size:13px}',
      '.dpc-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 10px}',
      '.dpc-head-main{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}',
      '.dpc-title{margin:0;font-size:15px;font-weight:500;line-height:22px;color:var(--dsw-alias-label-primary)}',
      '.dpc-versions{display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:12px;line-height:20px}',
      '.dpc-ver{font-family:var(--ds-font-family-code,ui-monospace,Menlo,monospace);font-variant-numeric:tabular-nums;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.dpc-ver-target{font-weight:700}',
      '.dpc-arrow{color:var(--dsw-alias-label-tertiary)}',
      '.dpc-badge{display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:999px;border:0.5px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-state-business-primary,var(--dsw-alias-label-secondary));font-size:10px;font-weight:600;line-height:18px;white-space:nowrap}',
      '.dpc-head-links{margin-left:auto;display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap}',
      '.dpc-link{color:var(--dsw-alias-brand-primary-new-colorprimary-new-color,var(--dsw-alias-state-business-primary,inherit));text-decoration:none}',
      '.dpc-link:hover{text-decoration:underline}',
      '.dpc-head-links .dpc-link{font-size:12px}',
      '.dpc-lead{margin:0 0 8px;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary)}',
      '.dpc-note{margin:0 0 8px;padding:6px 10px;border-radius:var(--dsw-radius-sm,8px);background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.5}',
      '.dpc-body{min-width:0}',
      '.dpc-entry{border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md,12px);background:var(--dsw-alias-bg-layer-1,transparent);padding:12px 14px}',
      '.dpc-entry + .dpc-entry{margin-top:10px}',
      '.dpc-entry-head{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;margin-bottom:6px}',
      '.dpc-entry-ver{font-family:var(--ds-font-family-code,ui-monospace,Menlo,monospace);font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.dpc-entry-date{font-size:11px;color:var(--dsw-alias-label-tertiary);white-space:nowrap}',
      '.dpc-entry-body{max-height:360px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-scrollbar-bg-l2,transparent) transparent;padding-right:4px;font-size:13px;line-height:1.65;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}',
      '.dpc-entry-foot{margin-top:6px}',
      '.dpc-entry-foot .dpc-link{font-size:11px}',
      '.dpc-h{margin:10px 0 4px;font-size:12.5px;font-weight:600;line-height:1.5;color:var(--dsw-alias-label-primary)}',
      '.dpc-h:first-child{margin-top:0}',
      '.dpc-p{margin:0 0 6px}',
      '.dpc-p:last-child{margin-bottom:0}',
      '.dpc-list{display:flex;flex-direction:column;gap:3px;margin:0 0 8px;padding-left:18px}',
      '.dpc-list:last-child{margin-bottom:0}',
      '.dpc-code{padding:1px 4px;border-radius:4px;background:var(--dsw-alias-interactive-bg-hover);font-family:var(--ds-font-family-code,ui-monospace,Menlo,monospace);font-size:12px;overflow-wrap:anywhere}',
      '.dpc-pre{margin:0 0 8px;padding:8px 10px;border-radius:var(--dsw-radius-sm,8px);background:var(--dsw-alias-interactive-bg-hover);overflow-x:auto;font-family:var(--ds-font-family-code,ui-monospace,Menlo,monospace);font-size:12px;line-height:1.55}',
      '.dpc-hr{border:0;border-top:0.5px solid var(--dsw-alias-border-l2);margin:8px 0}',
      '.dpc-state{display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:var(--dsw-radius-md,10px);background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.55}',
      '.dpc-state-col{flex-direction:column;align-items:flex-start;gap:6px}',
      '.dpc-state-title{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.dpc-state p{margin:0}',
      '.dpc-spin{flex:none;width:12px;height:12px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:dpc-spin .8s linear infinite}',
      '@keyframes dpc-spin{to{transform:rotate(360deg)}}',
      '.dpc-btn{display:inline-flex;align-items:center;justify-content:center;height:28px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-sm,8px);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;cursor:pointer}',
      '.dpc-btn:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.dpc-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:8px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary)}',
      '.dpc-foot-links{display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap}',
      '.dpc-action{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:36px;padding:0 12px;border:0.5px solid transparent;border-radius:var(--dsw-radius-md,10px);box-shadow:inset 0 0 0 var(--dsh-hairline-width,.5px) var(--dsw-alias-border-l3);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;cursor:pointer}',
      '.dpc-action:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.dpc-action:focus-visible,.dpc-btn:focus-visible,.dpc-link:focus-visible,.dpc-close:focus-visible,.dpc-scroll:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}',
      '.dpc-action-icon{display:inline-flex;width:14px;height:14px;align-items:center;justify-content:center;flex:none}',
      '.dpc-pop{position:fixed;z-index:1150;display:flex;flex-direction:column;box-sizing:border-box;border:0.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md,12px);background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-layer-1,#fff));color:var(--dsw-alias-label-primary);box-shadow:0 12px 32px rgba(0,0,0,.28);font-family:inherit;font-size:13px;line-height:1.55;overflow:hidden;animation:dpc-in 140ms ease-out}',
      '.dpc-pop *{box-sizing:border-box}',
      '@keyframes dpc-in{from{opacity:0;transform:translateY(4px)}}',
      '.dpc-pop-head{display:flex;align-items:center;gap:8px;padding:12px 10px 10px 16px;border-bottom:0.5px solid var(--dsw-alias-border-l2);flex:none}',
      '.dpc-pop-head-main{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}',
      '.dpc-pop-title{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;font-size:13px;font-weight:600;line-height:20px;color:var(--dsw-alias-label-primary)}',
      '.dpc-pop-sub{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary)}',
      '.dpc-pop-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:220px;color:var(--dsw-alias-label-secondary)}',
      '.dpc-close{flex:none;display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;padding:0;border:0;border-radius:var(--dsw-radius-sm,8px);background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:18px;line-height:1;cursor:pointer}',
      '.dpc-close:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
      '.dpc-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:12px 16px 14px;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-scrollbar-bg-l2,transparent) transparent;outline-offset:-2px}',
      '.dpc-scroll .dpc-entry{background:transparent}',
      '.dpc-pop-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;flex:none;padding:8px 16px;border-top:0.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px}',
      '@media (prefers-reduced-motion:reduce){.dpc-pop{animation:none}.dpc-spin{animation:none}}',
    ].join(String.fromCharCode(10))

    const notesCache = new Map()

    function isZh() {
      if (typeof document === 'undefined') return false
      const lang = document.documentElement && document.documentElement.lang ? document.documentElement.lang : ''
      if (/^zh/i.test(lang)) return true
      if (lang) return false
      return typeof navigator !== 'undefined' && /^zh/i.test(navigator.language || '')
    }

    function requestNotes(name, version, lang, force) {
      const key = name + '@' + version + '|' + lang
      if (!force && notesCache.has(key)) return notesCache.get(key)
      const url = NOTES_PATH + '?name=' + encodeURIComponent(name) + '&version=' + encodeURIComponent(version) + '&lang=' + lang + (force ? '&refresh=1' : '')
      const promise = fetch(url, { headers: { Accept: 'application/json' } }).then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status)
        return res.json()
      }).then((data) => {
        if (!data || data.ok !== true) throw new Error('bad payload')
        return data
      })
      notesCache.set(key, promise)
      promise.catch(() => { if (notesCache.get(key) === promise) notesCache.delete(key) })
      return promise
    }

    function useNotes(name, version) {
      const lang = isZh() ? 'zh' : 'en'
      const [state, setState] = React.useState({ phase: 'loading' })
      const [nonce, setNonce] = React.useState(0)
      React.useEffect(() => {
        let alive = true
        setState({ phase: 'loading' })
        requestNotes(name, version, lang, nonce > 0).then((data) => {
          if (alive) setState({ phase: 'ready', data })
        }).catch(() => {
          if (alive) setState({ phase: 'error' })
        })
        return () => { alive = false }
      }, [name, version, lang, nonce])
      const retry = React.useCallback(() => {
        notesCache.delete(name + '@' + version + '|' + lang)
        setNonce(value => value + 1)
      }, [name, version, lang])
      return [state, retry]
    }

    function sourceLabel(source, t) {
      if (source === 'local') return t('sourceLocal')
      if (source === 'npm') return t('sourceNpm')
      if (source === 'repo') return t('sourceRepo')
      if (source === 'releases') return t('sourceReleases')
      if (source === 'mixed') return t('sourceMixed')
      return t('sourceNone')
    }

    function plainText(text) {
      return String(text || '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, level, inner) => '\n## ' + inner.replace(/<[^>]+>/g, '') + '\n')
        .replace(/<li[^>]*>/gi, '\n- ')
        .replace(/<\/(?:p|div|li|ul|ol|tr)>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&#x27;/g, "'")
    }

    function renderInline(text, keyPrefix) {
      const out = []
      const re = /`([^`\n]+)`|\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)|\*\*([^*\n]+)\*\*|(https?:\/\/[^\s<>()]+)/g
      let last = 0
      let match
      let n = 0
      while ((match = re.exec(text)) !== null) {
        if (match.index > last) out.push(text.slice(last, match.index))
        const key = keyPrefix + '-' + (n++)
        if (match[1] !== undefined) {
          out.push(h('code', { key, className: 'dpc-code' }, match[1]))
        } else if (match[2] !== undefined) {
          out.push(h('a', { key, className: 'dpc-link', href: match[3], target: '_blank', rel: 'noreferrer noopener' }, match[2]))
        } else if (match[4] !== undefined) {
          out.push(h('strong', { key }, match[4]))
        } else if (match[5] !== undefined) {
          let url = match[5]
          const trimmed = url.replace(/[.,;:]+$/, '')
          const suffix = url.slice(trimmed.length)
          url = trimmed
          out.push(h('a', { key, className: 'dpc-link', href: url, target: '_blank', rel: 'noreferrer noopener' }, url))
          if (suffix) out.push(suffix)
        }
        last = re.lastIndex
      }
      if (last < text.length) out.push(text.slice(last))
      return out
    }

    function renderMarkdown(text) {
      const rows = plainText(text).replace(/\r\n?/g, '\n').split('\n')
      const blocks = []
      let list = null
      let listType = null
      let para = []
      let code = null
      let blockKey = 0
      const flushPara = () => {
        if (para.length === 0) return
        blocks.push(h('p', { key: 'b' + (blockKey++), className: 'dpc-p' }, renderInline(para.join(' '), 'p' + blockKey)))
        para = []
      }
      const flushList = () => {
        if (!list) return
        blocks.push(h(listType === 'ol' ? 'ol' : 'ul', { key: 'b' + (blockKey++), className: 'dpc-list' }, list))
        list = null
        listType = null
      }
      for (const raw of rows) {
        const line = raw.trim()
        if (code !== null) {
          if (/^```/.test(line)) {
            blocks.push(h('pre', { key: 'b' + (blockKey++), className: 'dpc-pre' }, h('code', null, code.join('\n'))))
            code = null
          } else {
            code.push(raw)
          }
          continue
        }
        if (/^```/.test(line)) { flushPara(); flushList(); code = []; continue }
        if (!line) { flushPara(); flushList(); continue }
        if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) { flushPara(); flushList(); blocks.push(h('hr', { key: 'b' + (blockKey++), className: 'dpc-hr' })); continue }
        const heading = /^(#{1,6})\s+(.*)$/.exec(line)
        if (heading) { flushPara(); flushList(); blocks.push(h('div', { key: 'b' + (blockKey++), className: 'dpc-h' }, renderInline(heading[2], 'h' + blockKey))); continue }
        const bullet = /^[-*+]\s+(.*)$/.exec(line)
        if (bullet) {
          flushPara()
          if (!list || listType !== 'ul') { flushList(); list = []; listType = 'ul' }
          const itemKey = 'i' + blockKey + '-' + list.length
          list.push(h('li', { key: itemKey }, renderInline(bullet[1], itemKey)))
          continue
        }
        const ordered = /^\d+[.)]\s+(.*)$/.exec(line)
        if (ordered) {
          flushPara()
          if (!list || listType !== 'ol') { flushList(); list = []; listType = 'ol' }
          const itemKey = 'i' + blockKey + '-' + list.length
          list.push(h('li', { key: itemKey }, renderInline(ordered[1], itemKey)))
          continue
        }
        flushList()
        para.push(line)
      }
      if (code !== null) blocks.push(h('pre', { key: 'b' + (blockKey++), className: 'dpc-pre' }, h('code', null, code.join('\n'))))
      flushPara()
      flushList()
      return blocks
    }

    function Entries(props) {
      const entries = props.entries
      const t = props.t
      return h('div', { className: 'dpc-entries' }, entries.map((entry, index) => h('article', {
        key: entry.version + '-' + entry.source + '-' + index,
        className: 'dpc-entry',
        'data-version': entry.version,
      },
        h('header', { className: 'dpc-entry-head' },
          h('span', { className: 'dpc-entry-ver' }, 'v' + entry.version),
          entry.date ? h('span', { className: 'dpc-entry-date' }, t('published', { date: entry.date })) : null,
        ),
        h('div', { className: 'dpc-entry-body' }, renderMarkdown(entry.body)),
        entry.url ? h('div', { className: 'dpc-entry-foot' },
          h('a', { className: 'dpc-link', href: entry.url, target: '_blank', rel: 'noreferrer noopener' }, t('openSource')),
        ) : null,
      )))
    }

    function HistoryIcon() {
      return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
        h('path', { d: 'M2.8 8a5.2 5.2 0 1 0 1.55-3.68M2.8 3v2.8h2.8', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        h('path', { d: 'M8 5.3V8l1.9 1.1', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      )
    }

    function ChangelogSection(props) {
      const t = props.t
      const subject = props.subject
      const pkg = subject && subject.kind === 'bundle' ? subject.pkg : null
      if (!pkg || !pkg.installed || !pkg.version) return null
      const [state, retry] = useNotes(pkg.name, pkg.version)
      const data = state.phase === 'ready' ? state.data : null
      const entries = data && Array.isArray(data.entries) ? data.entries : []
      const updated = !!(data && data.hasUpdate && data.target)
      const repoUrl = data && data.repository ? data.repository : null
      let body
      if (state.phase === 'loading') {
        body = h('div', { className: 'dpc-state', role: 'status' },
          h('span', { className: 'dpc-spin', 'aria-hidden': 'true' }),
          h('span', null, t('loading')),
        )
      } else if (state.phase === 'error') {
        body = h('div', { className: 'dpc-state dpc-state-col', role: 'alert' },
          h('p', { className: 'dpc-state-title' }, t('errorTitle')),
          h('p', null, t('errorHint')),
          h('button', { type: 'button', className: 'dpc-btn', onClick: retry }, t('retry')),
        )
      } else if (entries.length === 0) {
        body = h('div', { className: 'dpc-state dpc-state-col' },
          h('p', { className: 'dpc-state-title' }, t('emptyTitle')),
          h('p', null, repoUrl ? t('emptyHint', { version: pkg.version }) : t('emptyHintNoRepo')),
          repoUrl ? h('a', { className: 'dpc-link', href: repoUrl, target: '_blank', rel: 'noreferrer noopener' }, t('viewOnGithub')) : null,
        )
      } else {
        body = h('div', null,
          data.mode === 'fallback' ? h('p', { className: 'dpc-note' }, t('fallbackNote', { version: pkg.version, shown: entries[0].version })) : null,
          h(Entries, { entries, t }),
        )
      }
      return h('section', {
        className: 'dpc-section',
        'data-dsh-plugin-changelog': 'section',
        'data-state': state.phase,
      },
        h('style', null, CSS),
        h('header', { className: 'dpc-head' },
          h('div', { className: 'dpc-head-main' },
            h('h4', { className: 'dpc-title' }, t('sectionTitle')),
            h('div', { className: 'dpc-versions' },
              h('span', { className: 'dpc-ver' }, 'v' + pkg.version),
              updated ? h(React.Fragment, null,
                h('span', { className: 'dpc-arrow', 'aria-hidden': 'true' }, '→'),
                h('span', { className: 'dpc-ver dpc-ver-target' }, 'v' + data.target),
                h('span', { className: 'dpc-badge' }, t('newerBadge')),
              ) : null,
            ),
          ),
          h('div', { className: 'dpc-head-links' },
            repoUrl ? h('a', { className: 'dpc-link', href: repoUrl, target: '_blank', rel: 'noreferrer noopener' }, t('viewOnGithub')) : null,
          ),
        ),
        updated ? h('p', { className: 'dpc-lead' }, t('updateLead', { from: pkg.version, to: data.target })) : null,
        h('div', { className: 'dpc-body', 'aria-busy': state.phase === 'loading' || undefined, 'aria-live': 'polite' }, body),
        entries.length > 0 ? h('footer', { className: 'dpc-foot' },
          h('span', null, t('fromSource', { source: sourceLabel(data.source, t) })),
          h('span', { className: 'dpc-foot-links' },
            data.changelogUrl ? h('a', { className: 'dpc-link', href: data.changelogUrl, target: '_blank', rel: 'noreferrer noopener' }, t('viewFullChangelog')) : null,
          ),
        ) : null,
      )
    }

    function ChangelogAction(props) {
      const t = props.t
      const subject = props.subject
      const pkg = subject && subject.kind === 'bundle' ? subject.pkg : null
      if (!pkg || !pkg.installed || !pkg.version) return null
      const [state, retry] = useNotes(pkg.name, pkg.version)
      const data = state.phase === 'ready' ? state.data : null
      const entries = data && Array.isArray(data.entries) ? data.entries : []
      const updated = !!(data && data.hasUpdate && data.target)
      const [open, setOpen] = React.useState(false)
      const [pinned, setPinned] = React.useState(false)
      const [rect, setRect] = React.useState(null)
      const buttonRef = React.useRef(null)
      const popRef = React.useRef(null)
      const closeTimer = React.useRef(null)
      const hoverRef = React.useRef(false)
      const suppressFocusRef = React.useRef(false)
      const popId = React.useId()

      const clearCloseTimer = React.useCallback(() => {
        if (closeTimer.current !== null) {
          window.clearTimeout(closeTimer.current)
          closeTimer.current = null
        }
      }, [])
      const openMenu = React.useCallback(() => {
        clearCloseTimer()
        const el = buttonRef.current
        if (el) setRect(el.getBoundingClientRect())
        setOpen(true)
      }, [clearCloseTimer])
      const scheduleClose = React.useCallback(() => {
        clearCloseTimer()
        closeTimer.current = window.setTimeout(() => {
          closeTimer.current = null
          if (pinned || hoverRef.current) return
          const active = typeof document !== 'undefined' ? document.activeElement : null
          if (active && popRef.current && popRef.current.contains(active)) return
          setOpen(false)
        }, 220)
      }, [clearCloseTimer, pinned])
      const closeMenu = React.useCallback((focusButton) => {
        clearCloseTimer()
        hoverRef.current = false
        setPinned(false)
        setOpen(false)
        if (focusButton) {
          const el = buttonRef.current
          if (el) {
            // Escape is keyboard input, so focusing the button would match
            // :focus-visible and reopen the menu without this guard.
            suppressFocusRef.current = true
            el.focus()
            window.setTimeout(() => { suppressFocusRef.current = false }, 0)
          }
        }
      }, [clearCloseTimer])

      React.useEffect(() => () => { clearCloseTimer() }, [clearCloseTimer])

      React.useEffect(() => {
        if (!open) return undefined
        const sync = () => {
          const el = buttonRef.current
          if (el) setRect(el.getBoundingClientRect())
        }
        const onPointerDown = (event) => {
          if (buttonRef.current && buttonRef.current.contains(event.target)) return
          if (popRef.current && popRef.current.contains(event.target)) return
          closeMenu(false)
        }
        const onKeyDown = (event) => {
          if (event.key === 'Escape') closeMenu(true)
        }
        window.addEventListener('resize', sync)
        window.addEventListener('scroll', sync, true)
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKeyDown)
        return () => {
          window.removeEventListener('resize', sync)
          window.removeEventListener('scroll', sync, true)
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKeyDown)
        }
      }, [open, closeMenu])

      let popStyle = null
      if (open && rect) {
        const vw = window.innerWidth
        const vh = window.innerHeight
        const width = Math.min(440, vw - 24)
        const left = Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, vw - width - 12))
        const aboveSpace = rect.top - 20
        const belowSpace = vh - rect.bottom - 28
        const above = aboveSpace >= 220 || aboveSpace >= belowSpace
        const maxHeight = Math.max(160, Math.min(520, above ? aboveSpace : belowSpace))
        popStyle = { left: left + 'px', width: width + 'px', maxHeight: maxHeight + 'px' }
        if (above) popStyle.bottom = Math.max(12, vh - rect.top + 8) + 'px'
        else popStyle.top = Math.max(12, rect.bottom + 8) + 'px'
      }

      let popBody
      if (state.phase === 'loading') {
        popBody = h('div', { className: 'dpc-state', role: 'status' },
          h('span', { className: 'dpc-spin', 'aria-hidden': 'true' }),
          h('span', null, t('loading')),
        )
      } else if (state.phase === 'error') {
        popBody = h('div', { className: 'dpc-state dpc-state-col', role: 'alert' },
          h('p', { className: 'dpc-state-title' }, t('errorTitle')),
          h('p', null, t('errorHint')),
          h('button', { type: 'button', className: 'dpc-btn', onClick: retry }, t('retry')),
        )
      } else if (entries.length === 0) {
        popBody = h('div', { className: 'dpc-state dpc-state-col' },
          h('p', { className: 'dpc-state-title' }, t('emptyTitle')),
          h('p', null, data && data.repository ? t('emptyHint', { version: pkg.version }) : t('emptyHintNoRepo')),
          data && data.repository ? h('a', { className: 'dpc-link', href: data.repository, target: '_blank', rel: 'noreferrer noopener' }, t('viewOnGithub')) : null,
        )
      } else {
        popBody = h('div', null,
          data.mode === 'fallback' ? h('p', { className: 'dpc-note' }, t('fallbackNote', { version: pkg.version, shown: entries[0].version })) : null,
          h(Entries, { entries, t }),
        )
      }

      const popover = open && popStyle ? ReactDOM.createPortal(
        h('div', {
          ref: popRef,
          id: popId,
          className: 'dpc-pop',
          role: 'dialog',
          'aria-label': t('dialogLabel'),
          'data-dsh-plugin-changelog': 'popover',
          style: popStyle,
          onPointerEnter: () => { hoverRef.current = true; clearCloseTimer() },
          onPointerLeave: () => { hoverRef.current = false; scheduleClose() },
        },
          h('style', null, CSS),
          h('div', { className: 'dpc-pop-head' },
            h('div', { className: 'dpc-pop-head-main' },
              h('div', { className: 'dpc-pop-title' },
                h('span', null, t('sectionTitle')),
                h('span', { className: 'dpc-ver' }, 'v' + pkg.version),
                updated ? h(React.Fragment, null,
                  h('span', { className: 'dpc-arrow', 'aria-hidden': 'true' }, '→'),
                  h('span', { className: 'dpc-ver dpc-ver-target' }, 'v' + data.target),
                ) : null,
              ),
              h('div', { className: 'dpc-pop-sub' },
                h('span', { className: 'dpc-pop-name' }, pkg.name),
                updated ? h('span', { className: 'dpc-badge' }, t('newerBadge')) : null,
              ),
            ),
            h('button', {
              type: 'button',
              className: 'dpc-close',
              'aria-label': t('close'),
              onClick: () => closeMenu(true),
            }, '×'),
          ),
          h('div', {
            className: 'dpc-scroll',
            tabIndex: 0,
            role: 'region',
            'aria-label': t('sectionTitle'),
            'aria-busy': state.phase === 'loading' || undefined,
            'aria-live': 'polite',
          }, popBody),
          entries.length > 0 ? h('div', { className: 'dpc-pop-foot' },
            h('span', null, t('fromSource', { source: sourceLabel(data.source, t) })),
            (data.changelogUrl || data.repository) ? h('a', {
              className: 'dpc-link',
              href: data.changelogUrl || data.repository,
              target: '_blank',
              rel: 'noreferrer noopener',
            }, t('viewFullChangelog')) : null,
          ) : null,
        ),
        document.body,
      ) : null

      const button = h('button', {
        ref: buttonRef,
        type: 'button',
        className: 'dpc-action',
        'aria-label': t('actionLabel'),
        'aria-haspopup': 'dialog',
        'aria-expanded': open,
        'aria-controls': open ? popId : undefined,
        title: t('actionLabel'),
        onClick: () => {
          if (open && pinned) closeMenu(false)
          else { openMenu(); setPinned(true) }
        },
        onPointerEnter: () => { hoverRef.current = true; openMenu() },
        onPointerLeave: () => { hoverRef.current = false; scheduleClose() },
        onFocus: (event) => {
          if (suppressFocusRef.current) { suppressFocusRef.current = false; return }
          let visible = true
          try { visible = event.currentTarget.matches(':focus-visible') } catch { /* older engines */ }
          if (visible) openMenu()
        },
        onBlur: () => { scheduleClose() },
      },
        h('span', { className: 'dpc-action-icon', 'aria-hidden': 'true' }, HistoryIcon()),
        h('span', null, t('actionLabel')),
      )

      return h(React.Fragment, null, button, popover)
    }

    function apply(ctx) {
      ctx.effect(() => {
        const disposeLocale = ctx.locale.register(NS, DICT)
        const disposeSection = ctx.slots.inject('plugins.detail.section', () => ctx.slots.register({
          name: 'plugins.detail.section',
          id: 'dsh-plugin-changelog-section',
          order: 30,
          locale: NS,
        }, ChangelogSection))
        const disposeAction = ctx.slots.inject('plugins.detail.actions', () => ctx.slots.register({
          name: 'plugins.detail.actions',
          id: 'dsh-plugin-changelog-action',
          order: 30,
          locale: NS,
        }, ChangelogAction))
        return () => {
          try { disposeAction() } catch { /* already gone */ }
          try { disposeSection() } catch { /* already gone */ }
          try { disposeLocale() } catch { /* already gone */ }
        }
      }, 'dsh-plugin-changelog: client ui')
    }

    return {
      PKG_ID,
      NS,
      NOTES_PATH,
      DICT,
      CSS,
      apply,
      inject: ['slots', 'locale'],
    }
  },
})