import assert from 'node:assert/strict'
import test from 'node:test'
import { catalogFrom, summarizeBot } from './model.mjs'
import { connect, resolveCli } from './worker.mjs'

const catalog = [
  { id: '1', name: '质检', agent: 'codex' },
  { id: '1', name: '质检', agent: 'codex', server: { on: 'paired' } }
]
const [localBot, remoteBot] = catalogFrom({ bots: catalog })
const feed = (agents = []) => ({
  hostScope: { hostIds: ['local'], omittedHostIds: [] },
  worktrees: [{ bot: localBot.name, hostId: 'local', agents }]
})

test('on Windows the worker resolves the native executable, including paths with spaces', () => {
  const runtime = {
    platform: 'win32',
    execPath: String.raw`D:\Work Tools\Orca\Orca.exe`,
    env: { LOCALAPPDATA: String.raw`C:\Users\Example User\AppData\Local` }
  }
  const custom = String.raw`D:\Work Tools\Orca\resources\bin\orca.exe`
  const standard = String.raw`C:\Users\Example User\AppData\Local\Programs\Orca\resources\bin\orca.exe`
  assert.equal(resolveCli(runtime, path => path === custom || path === standard), custom)
  assert.equal(resolveCli(runtime, path => path === standard), standard)
  assert.equal(resolveCli(runtime, () => false), 'orca.exe')
})

test('reads active tasks and distinguishes waiting from idle', () => {
  const running = { state: 'working', taskTitle: '复核附件预览', stateStartedAt: 100 }
  const waiting = { state: 'blocked', prompt: '确认测试环境', stateStartedAt: 101 }
  const finished = { state: 'done', prompt: '更新测试用例', stateStartedAt: 102 }
  assert.equal(summarizeBot(localBot, feed([running])).state, 'working')
  const concurrent = summarizeBot(localBot, feed([running, waiting, finished]))
  assert.equal(concurrent.state, 'waiting')
  assert.deepEqual(concurrent.tasks.map(task => task.title), ['确认测试环境', '复核附件预览'])
  const idle = summarizeBot(localBot, feed([finished]))
  assert.equal(idle.state, 'idle')
  assert.equal(idle.recent.title, '更新测试用例')
})

test('an unavailable, partial or unreadable feed never implies idle', () => {
  assert.equal(summarizeBot(localBot, null).state, 'unknown')
  assert.equal(summarizeBot(localBot, { ...feed(), truncated: true }).state, 'unknown')
  assert.equal(summarizeBot(localBot, feed([{ state: 'unrecognized' }])).state, 'unknown')
  assert.equal(summarizeBot({ ...localBot, paused: true }, null).state, 'paused')
})

test('the worker reads selected hosts only and isolates same-named Bots', async () => {
  const handlers = new Map()
  const calls = []
  connect({ panels: { handle: (name, handler) => handlers.set(name, handler) } }, async (args, host) => {
    if (args[0] === 'bot') return { bots: catalog }
    calls.push(host)
    if (host === 'paired') throw new Error('fixture unavailable')
    return feed([{ state: 'working', taskTitle: '本机任务' }])
  })
  const readTeam = handlers.get('team.snapshot')
  const initial = await readTeam({ ids: [] })
  assert.equal(initial.catalog.length, 2)
  assert.deepEqual(calls, [])
  const team = await readTeam({ ids: [localBot.id, remoteBot.id] })
  assert.notEqual(localBot.id, remoteBot.id)
  assert.deepEqual(team.members.map(bot => bot.state), ['working', 'unknown'])
  assert.deepEqual(calls, ['local', 'paired'])
})
