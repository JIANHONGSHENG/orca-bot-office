const waitingStates = new Set(['waiting', 'blocked', 'permission', 'needs-input', 'needsInput'])
const knownIdleStates = new Set(['done', 'idle', 'inactive', 'failed', 'interrupted', 'stopped', 'completed', 'cancelled'])

export function catalogFrom(result) {
  return Array.from(new Map(result.bots.filter(bot => bot.id && bot.name).map(bot => {
    const host = bot.server?.on || 'local'
    const id = JSON.stringify([host, bot.id])
    return [id, {
      id, host, name: bot.name, engine: bot.agent || '',
      role: brief(bot.specialty, 90), paused: bot.paused === true
    }]
  })).values())
}

export function brief(value, limit = 160) {
  if (typeof value !== 'string') return ''
  const label = value.trim().replace(/\s+/g, ' ')
  const chars = Array.from(label)
  return chars.length > limit ? chars.slice(0, limit - 1).join('') + '…' : label
}

function sessionState(session) {
  const states = [session.mainAgent?.state, session.state, session.activity?.status]
  if (states.some(state => waitingStates.has(state))) return 'waiting'
  if (states.includes('working') || states.includes('running')) return 'working'
  return states.some(state => knownIdleStates.has(state)) ? 'idle' : 'unknown'
}

function toTask(session, workspace, state) {
  return {
    state,
    title: brief(session.taskTitle) || brief(session.prompt) ||
      brief(session.conversationName) || brief(workspace.displayName) || '会话任务',
    at: session.stateStartedAt ?? session.updatedAt ?? null,
    chat: typeof session.orcaSessionId === 'string' ? session.orcaSessionId : null
  }
}

export function summarizeBot(bot, feed) {
  const rows = feed?.worktrees?.filter(row => row.hostId === 'local' && row.bot === bot.name) || []
  const tasks = []
  let recent = null
  let uncertain = false

  for (const row of rows) {
    const agents = (row.agents || []).filter(agent => !agent.parentPaneKey)
    const states = agents.map(sessionState)
    if (states.includes('unknown') || row.unverifiableTerminalCount > 0) uncertain = true
    if (waitingStates.has(row.status) && !states.includes('waiting')) {
      tasks.push(toTask({}, row, 'waiting'))
    }
    if (row.status === 'working' && !states.includes('working')) {
      tasks.push(toTask({}, row, 'working'))
    }
    for (const [index, session] of agents.entries()) {
      const state = states[index]
      const task = toTask(session, row, state)
      if (state === 'working' || state === 'waiting') tasks.push(task)
      if (task.at && (!recent || task.at > recent.at)) recent = task
    }
  }

  tasks.sort((a, b) => (b.at || 0) - (a.at || 0))
  const covered = feed?.hostScope?.hostIds?.includes('local') &&
    !feed.hostScope.omittedHostIds?.includes('local') && !feed.truncated
  let state = 'unknown'
  if (tasks.some(task => task.state === 'waiting')) state = 'waiting'
  else if (tasks.length) state = 'working'
  else if (bot.paused) state = 'paused'
  else if (covered && !uncertain) state = 'idle'

  return { ...bot, state, tasks, recent }
}
