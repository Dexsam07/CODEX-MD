const { bot, setVar, lang, parsedJid } = require('../lib/')


function parseReadValue(match) {
  const input = match.trim().toLowerCase()
  if (input === 'on' || input === 'true') return 'true'
  if (input === 'off' || input === 'false') return 'false'
  const [includePart, ...ignoreParts] = input.split(/\bignore\b/)
  const hasIgnore = ignoreParts.length > 0
  const excludeJids = hasIgnore ? parsedJid(ignoreParts.join(' ')) : []
  if (hasIgnore && !excludeJids.length) return null
  const include = []
  for (const token of includePart.split(/[\s,]+/).filter(Boolean)) {
    if (token === 'p' || token === 'g') {
      include.push(token)
    } else {
      const jid = parsedJid(token)[0]
      if (!jid) return null
      include.push(jid)
    }
  }
  if (!include.length && !hasIgnore) return null
  const exclude = hasIgnore ? `ignore ${excludeJids.join(',')}` : ''
  return [include.join(','), exclude].filter(Boolean).join(' ')
}

async function handleSetting(message, setting, match) {
  if (match === 'on' || match === 'off') {
    await setVar(
      {
        [setting]: match === 'on' ? 'true' : match === 'off' ? 'false' : match,
      },
      message.id
    )
  }
}

const DEFAULT_STATUS_EMOJI = '💚'
const isOff = (v) =>
  !v || ['false', 'off', 'null', 'undefined', ''].includes(String(v).trim().toLowerCase())
// "💚.🔥", "💚,🔥", "💚 🔥" and "💚🔥" all mean the same list; the lib only
// splits on commas, so store commas and drop anything that is not an emoji
const statusEmojis = (value) => {
  const parts = String(value || '')
    .replace(/^emoji\b/i, '')
    .split(/[\s,.|/]+/)
    .filter(Boolean)
  const graphemes = (text) => {
    try {
      return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((s) => s.segment)
    } catch (e) {
      return Array.from(text)
    }
  }
  return parts
    .flatMap(graphemes)
    .filter((g) => /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20E3]/u.test(g))
}
const sessionEnv = (id) => {
  try {
    return require('../lib/config')[id].env || {}
  } catch (e) {
    return {}
  }
}
const statusInfo = (id) => {
  const env = sessionEnv(id)
  const view = isOff(env.AUTO_STATUS_VIEW) ? 'off' : env.AUTO_STATUS_VIEW === 'true' ? 'on' : env.AUTO_STATUS_VIEW
  const react = isOff(env.STATUS_VIEW_EMOJI) ? 'off' : env.STATUS_VIEW_EMOJI
  return `*Status seen :* ${view}\n*Status react :* ${react}`
}

bot(
  {
    pattern: 'status ?(.*)',
    desc: lang.plugins.status.desc,
    type: 'whatsapp',
  },
  async (message, match) => {
    match = (match || '').trim()
    if (!match) {
      return await message.send(
        `${statusInfo(message.id)}\n\n${lang.plugins.status.usage}\nstatus react 💚,🔥 | status react off`
      )
    }
    const [cmd, ...rest] = match.split(/\s+/)
    const first = cmd.toLowerCase()

    if (first === 'react') {
      const value = rest.join(' ').trim()
      if (!value) return await message.send('Usage: status react 💚,🔥 | status react emoji 💚.🔥 | status react off')
      const off = ['off', 'false'].includes(value.replace(/^emoji\b\s*/i, '').toLowerCase())
      const emojis = off ? [] : statusEmojis(value)
      if (!off && !emojis.length) {
        return await message.send('Usage: status react 💚,🔥 | status react emoji 💚.🔥 | status react off')
      }
      await setVar({ STATUS_VIEW_EMOJI: off ? 'false' : emojis.join(',') }, message.id)
      // a reaction only goes out for a status the bot handles, so seen must be on
      if (!off && isOff(sessionEnv(message.id).AUTO_STATUS_VIEW)) {
        await setVar({ AUTO_STATUS_VIEW: 'true' }, message.id)
      }
      return await message.send(statusInfo(message.id))
    }

    if (first === 'on' || first === 'off') {
      await setVar({ AUTO_STATUS_VIEW: first === 'on' ? 'true' : 'false' }, message.id)
      // first time only: "status react off" stays off, a broken stored
      // value (plain text instead of an emoji) is repaired to the default
      const emoji = sessionEnv(message.id).STATUS_VIEW_EMOJI
      if (
        first === 'on' &&
        (emoji === undefined || emoji === null || String(emoji).trim() === '' || (!isOff(emoji) && !statusEmojis(emoji).length))
      ) {
        await setVar({ STATUS_VIEW_EMOJI: DEFAULT_STATUS_EMOJI }, message.id)
      }
      return await message.send(statusInfo(message.id))
    }

    // no-dl, hide-view, except-view <jid,...>, only-view <jid,...>, &delay
    const modes = ['no-dl', 'hide-view', 'except-view', 'only-view', '&delay']
    const lowerMatch = match.toLowerCase()
    if (!modes.some((m) => lowerMatch.includes(m))) {
      return await message.send(lang.plugins.status.usage)
    }
    // except-view/only-view with no number would silently view every status
    if (
      (lowerMatch.includes('except-view') || lowerMatch.includes('only-view')) &&
      !parsedJid(match).length
    ) {
      return await message.send(lang.plugins.status.usage)
    }
    await setVar({ AUTO_STATUS_VIEW: match }, message.id)
    await message.send(statusInfo(message.id))
  }
)

bot(
  {
    pattern: 'call ?(.*)',
    desc: lang.plugins.call.desc,
    type: 'whatsapp',
  },
  async (message, match) => {
    if (!match) {
      return await message.send(lang.plugins.call.usage)
    }
    await handleSetting(message, 'REJECT_CALL', match)
    await message.send(lang.plugins.common.update)
  }
)

bot(
  {
    pattern: 'read ?(.*)',
    desc: lang.plugins.read.desc,
    type: 'whatsapp',
  },
  async (message, match) => {
    if (!match) {
      return await message.send(lang.plugins.read.usage)
    }
    const value = parseReadValue(match)
    if (value === null) {
      return await message.send(lang.plugins.read.usage)
    }
    await setVar({ SEND_READ: value }, message.id)
    await message.send(lang.plugins.common.update)
  }
)

bot(
  {
    pattern: 'online ?(.*)',
    desc: lang.plugins.online.desc,
    type: 'whatsapp',
  },
  async (message, match) => {
    if (!match) {
      return await message.send(lang.plugins.online.usage)
    }
    await handleSetting(message, 'ALWAYS_ONLINE', match)
    await message.send(lang.plugins.common.update)
  }
)
