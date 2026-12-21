import { officeArt } from './office-art.mjs'

const byId = id => document.getElementById(id)
const roster = byId('roster')
const office = byId('office')
const picker = byId('picker')
const search = byId('search')
const notice = byId('notice')
const refreshButton = byId('refresh')
const manage = byId('manage')
const storageKey = 'team-members'
const labels = {
  all: '全部', working: '忙碌', idle: '空闲', waiting: '待确认',
  paused: '已暂停', unknown: '状态未知'
}
const order = ['all', 'working', 'idle', 'waiting', 'paused', 'unknown']
const timeFormat = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' })
const dateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
let selection = new Map()
let snapshot = null
let failed = false
let filter = 'all'
let pending = false
let refreshAgain = false
let ready = false
let dragId = null
let saving = false

function node(tag, className, content) {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (content) element.textContent = content
  return element
}

function button(className, label, action) {
  const control = node('button', className, label)
  control.type = 'button'
  control.addEventListener('click', action)
  return control
}

function avatar(bot) {
  const words = bot.name.match(/[\p{L}\p{N}]+/gu) || ['Bot']
  const mark = words.length === 1
    ? Array.from(words[0]).slice(0, 2).join('')
    : words.slice(0, 2).map(word => Array.from(word)[0]).join('')
  const element = node('span', 'avatar', mark.toUpperCase())
  element.dataset.tone = [...bot.id].reduce((sum, letter) => sum + letter.codePointAt(0), 0) % 4
  element.setAttribute('aria-hidden', 'true')
  return element
}

function formatTime(at) {
  const date = new Date(at)
  if (!Number.isFinite(date.valueOf())) return ''
  return date.toDateString() === new Date().toDateString() ? timeFormat.format(date) : dateFormat.format(date)
}

function taskRow(bot, task, prefix) {
  const item = node('div', 'task')
  const text = task.title
  if (task.chat) {
    const open = button('task-title task-open', text, async () => {
      open.disabled = true
      try {
        await globalThis.orca.plugin.request('team.openChat', { botId: bot.id, chat: task.chat })
      } catch {
        notice.textContent = '暂时无法打开这段会话。'
      } finally {
        open.disabled = false
      }
    })
    open.title = text
    item.append(open)
  } else {
    const title = node('div', 'task-title', text)
    title.title = text
    item.append(title)
  }
  const details = [prefix, task.at && formatTime(task.at)].filter(Boolean).join(' · ')
  if (details) item.append(node('span', 'task-time', details))
  return item
}

function card(bot) {
  const article = node('article', 'card')
  article.dataset.state = bot.state
  const identity = node('div', 'identity')
  identity.append(node('h3', '', bot.name))
  if (bot.role) {
    const role = node('p', 'role', bot.role)
    role.title = bot.role
    identity.append(role)
  }
  const head = node('div', 'card-head')
  head.append(identity, node('span', 'badge ' + bot.state, labels[bot.state]))
  const activity = node('div', 'activity')
  if (bot.tasks?.length) {
    for (const task of bot.tasks) activity.append(taskRow(bot, task, task.state === 'waiting' ? '等待回应' : '正在处理'))
  } else if (bot.recent && bot.state === 'idle') {
    activity.append(taskRow(bot, bot.recent, '最近任务'))
  } else {
    const messages = { idle: '暂无进行中的任务', paused: 'Bot 已在 Orca 中暂停', unknown: '暂时读不到运行状态' }
    activity.append(node('p', 'muted', messages[bot.state]))
  }
  article.append(officeArt(bot), head, activity, node('p', 'card-meta', [bot.engine, bot.host === 'local' ? '本机' : bot.host].filter(Boolean).join(' · ')))
  return article
}

function currentMembers() {
  const current = new Map(snapshot?.members.map(bot => [bot.id, bot]))
  return [...selection.values()].map(bot => !failed && current.has(bot.id) ? current.get(bot.id) : { ...bot, state: 'unknown' })
}

function empty(title, message) {
  const content = node('div', 'empty')
  content.append(officeArt({ id: 'office-empty', state: 'idle' }), node('h2', '', title))
  if (message) content.append(node('p', 'muted', message))
  return content
}

function render() {
  const bots = currentMembers()
  const counts = Object.fromEntries(order.map(key => [key, 0]))
  counts.all = bots.length
  for (const bot of bots) counts[bot.state]++
  if (!counts[filter] && filter !== 'all') filter = 'all'
  // Reuse filter buttons so a refresh never steals keyboard focus from the selected filter.
  const filters = byId('filters')
  filters.hidden = !bots.length
  if (!filters.childElementCount) {
    for (const key of order) {
      const tab = button('filter', labels[key], () => { filter = key; render() })
      tab.dataset.filter = key
      filters.append(tab)
    }
  }
  for (const tab of filters.children) {
    const key = tab.dataset.filter
    tab.textContent = labels[key] + ' ' + counts[key]
    tab.setAttribute('aria-pressed', String(key === filter))
    tab.hidden = ['paused', 'unknown'].includes(key) && !counts[key]
  }

  const visible = filter === 'all' ? bots : bots.filter(bot => bot.state === filter)
  const rank = { waiting: 0, working: 1, idle: 2, paused: 3, unknown: 4 }
  visible.sort((a, b) => rank[a.state] - rank[b.state] || a.name.localeCompare(b.name, 'zh-CN'))
  const focus = document.activeElement
  // Keep a task link's focus when a background refresh delivers fresh data.
  const focusId = focus.closest?.('[data-member]')?.dataset.member
  const linkIndex = focusId ? [...focus.closest('[data-member]').querySelectorAll('button')].indexOf(focus) : -1
  roster.replaceChildren(...visible.map(bot => {
    const entry = card(bot)
    entry.dataset.member = bot.id
    return entry
  }))
  if (linkIndex >= 0) {
    const replacement = [...roster.children].find(entry => entry.dataset.member === focusId)
    replacement?.querySelectorAll('button')[linkIndex]?.focus({ preventScroll: true })
  }
  if (!visible.length) {
    roster.append(ready
      ? empty('团队还没有成员', '从「添加 Bot」选择已有成员，或将成员拖到这里。')
      : empty('正在加载 Bot 团队'))
  }
  byId('updated').textContent = pending ? '正在刷新' : snapshot ? '更新于 ' + formatTime(snapshot.checkedAt) : ''
  refreshButton.disabled = !ready || pending
  manage.disabled = !ready
  if (!picker.hidden && !dragId) renderChoices()
}

function renderChoices() {
  const query = search.value.trim().toLowerCase()
  const available = new Map(snapshot?.catalog.map(bot => [bot.id, bot]))
  const all = new Map([...selection, ...available])
  const entries = [...all.values()].filter(bot =>
    [bot.name, bot.role, bot.host].some(value => value?.toLowerCase().includes(query)))
  const choices = byId('choices')
  const focusId = document.activeElement?.dataset?.choiceId
  choices.replaceChildren()
  if (!entries.length) {
    const message = query ? '没有找到匹配的 Bot' : snapshot ? 'Orca 暂未发现可添加的 Bot' : '正在读取已有 Bot'
    choices.append(node('p', 'muted', message))
  }
  for (const bot of entries) {
    const added = selection.has(bot.id)
    const row = node('div', 'choice')
    row.draggable = !added && !saving
    row.addEventListener('dragstart', event => {
      dragId = bot.id
      event.dataTransfer.setData('text/plain', bot.name)
      event.dataTransfer.effectAllowed = 'copy'
    })
    row.addEventListener('dragend', () => {
      dragId = null
      office.classList.remove('drop')
    })
    const identity = node('div', 'identity')
    identity.append(node('h3', '', bot.name), node('p', 'role', [bot.host === 'local' ? '本机' : bot.host, bot.role].filter(Boolean).join(' · ')))
    const action = button('choice-action', added ? '移出' : '加入', () => toggle(bot))
    action.dataset.choiceId = bot.id
    action.setAttribute('aria-label', (added ? '移出 ' : '加入 ') + bot.name)
    action.disabled = saving
    row.append(avatar(bot), identity, action)
    choices.append(row)
    if (bot.id === focusId && !action.disabled) action.focus({ preventScroll: true })
  }
}

async function toggle(bot) {
  if (saving) return
  const next = new Map(selection)
  if (next.has(bot.id)) next.delete(bot.id)
  else next.set(bot.id, { id: bot.id, name: bot.name, host: bot.host })
  saving = true
  try {
    await globalThis.orca.storage.set(storageKey, [...next.values()])
    selection = next
    notice.textContent = ''
    void refresh()
  } catch {
    notice.textContent = '保存团队失败，请重试。'
  } finally {
    saving = false
    render()
  }
}

async function refresh() {
  if (!ready) return
  if (pending) {
    refreshAgain = true
    return
  }
  pending = true
  render()
  try {
    snapshot = await globalThis.orca.plugin.request('team.snapshot', { ids: [...selection.keys()] })
    failed = false
    notice.textContent = ''
  } catch {
    failed = true
    notice.textContent = 'Orca 未返回最新状态，稍后自动重试。'
  } finally {
    pending = false
    render()
    if (refreshAgain) {
      refreshAgain = false
      void refresh()
    }
  }
}

function showPicker(show) {
  picker.hidden = !show
  byId('drop-zone').hidden = !show
  manage.setAttribute('aria-expanded', String(show))
  if (show) {
    renderChoices()
    search.focus()
  } else {
    manage.focus()
  }
}

manage.addEventListener('click', () => showPicker(picker.hidden))
byId('close-picker').addEventListener('click', () => showPicker(false))
picker.addEventListener('keydown', event => {
  if (event.key === 'Escape') showPicker(false)
})
search.addEventListener('input', renderChoices)
refreshButton.addEventListener('click', refresh)
office.addEventListener('dragover', event => {
  if (!dragId) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'copy'
  office.classList.add('drop')
})
office.addEventListener('dragleave', event => {
  if (!event.relatedTarget || !office.contains(event.relatedTarget)) office.classList.remove('drop')
})
office.addEventListener('drop', event => {
  if (!dragId) return
  event.preventDefault()
  const bot = snapshot?.catalog.find(entry => entry.id === dragId)
  dragId = null
  office.classList.remove('drop')
  if (bot && !selection.has(bot.id)) void toggle(bot)
})

async function start() {
  try {
    const saved = await globalThis.orca.storage.get(storageKey)
    if (Array.isArray(saved)) {
      selection = new Map(saved.filter(bot => bot?.id && bot.name).map(bot => [bot.id, bot]))
    }
  } catch {
    notice.textContent = '暂时无法读取已保存的成员，请重新打开看板。'
    return
  }
  ready = true
  void refresh()
  const timer = setInterval(() => {
    if (!pending && !document.hidden) void refresh()
  }, 8000)
  window.addEventListener('pagehide', () => clearInterval(timer), { once: true })
}

render()
void start()
