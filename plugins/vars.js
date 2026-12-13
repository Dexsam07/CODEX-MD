const lib = require('../lib')
const { bot, setVar, getVars, delVar, sortObject, lang } = lib

// Features switched on with their own commands (.antilink on, .welcome on ...)
// are stored in the database, not in the vars, so .allvar never showed them.
const isOn = async (fn, ...args) => {
  try {
    if (typeof lib[fn] !== 'function') return false
    const res = await lib[fn](...args)
    return !!(res && res.enabled)
  } catch (e) {
    return false
  }
}

// Settings changed with commands (.delete p, .read on, .online on ...) live in
// the running session, and on some hosts getVars does not return them.
const norm = (v) => {
  const t = String(v === undefined || v === null ? '' : v).trim()
  return ['', 'null', 'undefined', 'false', 'off'].includes(t) ? '' : t
}
const liveSettings = (id, vars) => {
  try {
    const session = require('../lib/config')[id]
    const defaults = require('../config')
    if (!session || !session.env) return {}
    const out = {}
    // auto features are ON by default now; they must still show in .allvar
    // even when nobody changed them from the default
    const alwaysShow = ['AUTO_STATUS_VIEW', 'STATUS_VIEW_EMOJI', 'AREACT']
    for (const key of Object.keys(session.env)) {
      if (key in vars || key.startsWith('SECRET_') || !(key in defaults)) continue
      const value = norm(session.env[key])
      if (value && (value !== norm(defaults[key]) || alwaysShow.includes(key))) out[key] = session.env[key]
    }
    return out
  } catch (e) {
    return {}
  }
}
const sessionValue = (id, key) => {
  try {
    const session = require('../lib/config')[id]
    if (session && session.env && session.env[key] !== undefined && session.env[key] !== '') {
      return session.env[key]
    }
  } catch (e) {}
  try {
    const defaults = require('../config')
    if (defaults[key] !== undefined && defaults[key] !== '') return defaults[key]
  } catch (e) {}
  return undefined
}

const enabledFeatures = async (message) => {
  const { jid, id } = message
  const chat = []
  const everywhere = []
  if (String(jid).endsWith('@g.us')) {
    if (await isOn('getAntiLink', jid, id)) chat.push('antilink')
    if (await isOn('getFake', jid, id)) chat.push('antifake')
    if (await isOn('getWord', jid, id)) chat.push('antiword')
    if (await isOn('getSpam', jid, id)) chat.push('antispam')
    if (await isOn('getMessage', jid, 'welcome', id)) chat.push('welcome')
    if (await isOn('getMessage', jid, 'goodbye', id)) chat.push('goodbye')
    if (await isOn('getMute', jid, 'mute', id)) chat.push('amute')
    if (await isOn('getMute', jid, 'unmute', id)) chat.push('aunmute')
  }
  if (await isOn('getMention', id)) everywhere.push('mention')
  if (await isOn('getAntiGstatus')) everywhere.push('antigstatus')
  if (await isOn('getGroupMention')) everywhere.push('antigm')
  const lines = []
  if (chat.length) lines.push('*ON in this group*', ...chat.map((c) => `${c} = on`))
  if (everywhere.length) lines.push('*ON everywhere*', ...everywhere.map((c) => `${c} = on`))
  return lines.join('\n')
}

bot(
  {
    pattern: 'getvar ?(.*)',
    desc: lang.plugins.getvar.desc,
    type: 'vars',
  },
  async (message, match) => {
    if (!match) return await message.send(lang.plugins.getvar.usage)
    const vars = await getVars(message.id)
    match = match.trim().toUpperCase()
    // settings that live in the running session / config defaults (AREACT,
    // AUTO_STATUS_VIEW ...) are not in getVars on every host
    const value = vars[match] !== undefined && vars[match] !== '' ? vars[match] : sessionValue(message.id, match)
    if (value !== undefined) return await message.send(`${match} = ${value}`)
    return await message.send(lang.plugins.getvar.not_found.format(match))
  }
)

bot(
  {
    pattern: 'delvar ?(.*)',
    desc: lang.plugins.delvar.desc,
    type: 'vars',
  },
  async (message, match) => {
    if (!match) return await message.send(lang.plugins.delvar.usage)
    const vars = await getVars(message.id)
    match = match.toUpperCase()
    if (!vars[match]) return await message.send(lang.plugins.delvar.not_found.format(match))
    await delVar(match, message.id)
    await message.send(lang.plugins.delvar.deleted.format(match))
  }
)

bot(
  {
    pattern: 'setvar ?(.*)',
    desc: lang.plugins.setvar.desc,
    type: 'vars',
  },
  async (message, match) => {
    const [key, ...values] = match.split('=')
    if (!match || values.length === 0) return await message.send(lang.plugins.setvar.usage)
    const value = values.join('=').trim()
    const keyValue = key.trim().toUpperCase()
    await setVar({ [keyValue]: value }, message.id)
    await message.send(lang.plugins.setvar.success.format(keyValue, value))
  }
)

bot(
  {
    pattern: 'allvar ?(.*)',
    desc: lang.plugins.allvar.desc,
    type: 'vars',
  },
  async (message, match) => {
    const vars = await getVars(message.id)
    const sortedVars = sortObject({ ...vars, ...liveSettings(message.id, vars) })
    // never print the full session id or a secret in a chat
    for (const key of Object.keys(sortedVars)) {
      if (key === 'SESSION_ID' || /SECRET|TOKEN|PASSWORD|API_KEY|_KEY$/.test(key)) {
        sortedVars[key] = String(sortedVars[key]).slice(0, 6) + '****'
      }
    }
    const allVars = Object.entries(sortedVars)
      .map(([key, value]) => `${key} = ${value}`)
      .join('\n\n')
    const features = await enabledFeatures(message)

    await message.send([allVars, features].filter(Boolean).join('\n\n') || 'No vars set')
  }
)
