import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { win32 } from 'node:path'
import { promisify } from 'node:util'
import { catalogFrom, summarizeBot } from './model.mjs'

const exec = promisify(execFile)
export function resolveCli(runtime = process, exists = existsSync) {
  if (runtime.platform === 'win32') {
    const appRoots = [
      runtime.env.LOCALAPPDATA && win32.join(runtime.env.LOCALAPPDATA, 'Programs', 'Orca'),
      runtime.env.ProgramFiles && win32.join(runtime.env.ProgramFiles, 'Orca')
    ].filter(Boolean)
    const resources = [
      runtime.resourcesPath,
      win32.join(win32.dirname(runtime.execPath), 'resources'),
      ...appRoots.map(root => win32.join(root, 'resources'))
    ].filter(Boolean)
    return resources.map(root => win32.join(root, 'bin', 'orca.exe')).find(exists) || 'orca.exe'
  }

  const candidates = [
    '/Applications/Orca.app/Contents/Resources/bin/orca',
    '/opt/homebrew/bin/orca',
    '/usr/local/bin/orca'
  ]
  return candidates.find(exists) || 'orca'
}

const cli = resolveCli()

// Fixed CLI verbs and argument arrays. No chat bodies, credentials or raw CLI output leave the worker.
export async function runOrca(args, host = 'local') {
  const env = { ...process.env }
  delete env.ORCA_ENVIRONMENT
  delete env.ORCA_PAIRING_CODE
  const { stdout } = await exec(cli, [...args, '--environment=' + host, '--json'], {
    env, timeout: 9000, maxBuffer: 16 * 1024 * 1024, windowsHide: true
  })
  const envelope = JSON.parse(stdout)
  if (!envelope.ok) throw new Error('Orca 无法读取数据')
  return envelope.result
}

function cached(ttl, fetch) {
  let pending
  let value
  let expiry = 0
  return () => {
    if (pending) return pending
    if (Date.now() < expiry) return Promise.resolve(value)
    pending = fetch().then(result => {
      expiry = Date.now() + ttl
      value = result
      return result
    }).finally(() => { pending = null })
    return pending
  }
}

function selectedIds(input) {
  return new Set(Array.isArray(input?.ids) ? input.ids.filter(id => typeof id === 'string') : [])
}

export function connect(orca, run) {
  const listBots = cached(26000, async () => catalogFrom(await run(['bot', 'list'])))
  const feeds = new Map()
  function readHost(host) {
    if (!feeds.has(host)) {
      feeds.set(host, cached(3000, () => run(['worktree', 'ps', '--limit', '250'], host)))
    }
    return feeds.get(host)()
  }

  orca.panels.handle('team.snapshot', async input => {
    const catalog = await listBots()
    const selected = selectedIds(input)
    const bots = catalog.filter(bot => selected.has(bot.id))
    const hosts = [...new Set(bots.map(bot => bot.host))]
    const results = await Promise.all(hosts.map(async host => [
      host, await readHost(host).catch(() => null)
    ]))
    const feedsByHost = new Map(results)
    return {
      catalog,
      members: bots.map(bot => summarizeBot(bot, feedsByHost.get(bot.host))),
      checkedAt: Date.now()
    }
  })

  orca.panels.handle('team.openChat', async input => {
    const bot = (await listBots()).find(entry => entry.id === input?.botId)
    if (!bot || typeof input?.chat !== 'string' || !/^[a-f0-9-]{36}$/i.test(input.chat)) {
      throw new Error('找不到对应会话')
    }
    const { chats } = await run(['bot', 'chats', '--bot=' + bot.name, '--all'], bot.host)
    const chat = chats.find(entry => entry.id === input.chat)
    if (!chat) throw new Error('Orca 未找到对应会话')
    await run(['bot', 'chats', 'open', chat.id, '--bot=' + bot.name, '--focus'], bot.host)
    return { opened: true }
  })
}

export default function activate(orca) {
  connect(orca, runOrca)
}
