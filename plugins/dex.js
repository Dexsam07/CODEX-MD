// DexBaileys 1.11 features for CODEX MD: message auto-react, channel status,
// all-group status and button messages. Owner/sudo only, like other commands
// (the handler gate already limits pattern commands to owner/sudo).
const { bot, setVar, parseNewsLetterJId } = require('../lib/')

const sessionEnv = (id) => {
  try {
    return require('../lib/config')[id].env || {}
  } catch (e) {
    return {}
  }
}
const isOff = (v) => !v || ['false', 'off', 'null', 'undefined', ''].includes(String(v).trim().toLowerCase())

// Split an emoji list the ways users actually type it:
// "💚,🔥"  "💚.🔥.😍"  "💚 🔥"  "💚🔥"  ->  ['💚', '🔥', ...]
// Anything that is not an emoji grapheme is dropped, so a typo can never
// become a reaction WhatsApp silently refuses.
const graphemes = (text) => {
  try {
    return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((s) => s.segment)
  } catch (e) {
    return Array.from(text)
  }
}
const isEmoji = (g) => /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20E3]/u.test(g)
const splitEmojis = (value) =>
  String(value || '')
    .split(/[\s,.|/]+/)
    .flatMap((part) => graphemes(part))
    .filter(isEmoji)

// AREACT value: 'false' = off | '💚,🔥' = all chats | 'p 💚' = DM only |
// 'g 💚' = group only | 'false p 💚,🔥' = off, list kept for the next "on"
const parseAreact = (value, { keepOffList = false } = {}) => {
  if (!value || !String(value).trim()) return null
  const tokens = String(value).trim().split(/\s+/)
  let off = false
  if (['false', 'off', 'null', 'undefined'].includes(tokens[0].toLowerCase())) {
    off = true
    tokens.shift()
  }
  let scope = 'all'
  const scopeAt = tokens.findIndex((t) => ['p', 'g', 'dm', 'group'].includes(t.toLowerCase()))
  if (scopeAt !== -1) {
    const token = tokens.splice(scopeAt, 1)[0].toLowerCase()
    scope = token === 'dm' ? 'p' : token === 'group' ? 'g' : token
  }
  const emojis = splitEmojis(tokens.filter((t) => t.toLowerCase() !== 'emoji').join(' '))
  if (!emojis.length) return null
  if (off && !keepOffList) return null
  return { scope, emojis, off }
}
const formatAreact = ({ scope, emojis, off }) =>
  `${off ? 'false ' : ''}${scope === 'all' ? '' : scope + ' '}${emojis.join(',')}`
const areactInfo = (id) => {
  const parsed = parseAreact(sessionEnv(id).AREACT)
  if (!parsed) return '*Auto react :* off'
  const where = parsed.scope === 'p' ? 'DM only' : parsed.scope === 'g' ? 'group only' : 'all chats'
  return `*Auto react :* ${parsed.emojis.join(',')} (${where})`
}
const AUTOREACT_USAGE =
  'Usage:\nautoreact on | autoreact off\nautoreact emoji 💚.🔥.😍\nautoreact 💚,🔥\nautoreact p 💚 (DM only)\nautoreact g 💚 (group only)'

bot(
  {
    pattern: 'autoreact ?(.*)',
    desc: 'Auto react to incoming messages: autoreact on/off/emoji 💚.🔥/p/g',
    type: 'whatsapp',
  },
  async (message, match) => {
    match = (match || '').trim()
    if (!match) return await message.send(`${areactInfo(message.id)}\n\n${AUTOREACT_USAGE}`)
    // "autoreact emoji 💚.🔥" and "autoreact emoji on" both work
    const body = match.replace(/^emoji\b\s*/i, '').trim()
    const lower = body.toLowerCase()
    if (lower === 'off' || lower === 'false') {
      const current = parseAreact(sessionEnv(message.id).AREACT, { keepOffList: true })
      await setVar({ AREACT: current ? formatAreact({ ...current, off: true }) : 'false' }, message.id)
    } else if (lower === 'on' || lower === 'true') {
      const current = parseAreact(sessionEnv(message.id).AREACT, { keepOffList: true })
      await setVar(
        { AREACT: current ? formatAreact({ ...current, off: false }) : '💚' },
        message.id
      )
    } else {
      const parsed = parseAreact(body)
      if (!parsed) return await message.send(AUTOREACT_USAGE)
      await setVar({ AREACT: formatAreact(parsed) }, message.id)
    }
    return await message.send(areactInfo(message.id))
  }
)

// incoming messages only (fromMe: false); reacts when AREACT is set.
// The handler fires on-handlers for every message type, so media, stickers
// and voice notes get a reaction too, not just text.
const reactedRecently = new Set()
bot({ on: 'text', fromMe: false, type: 'autoreact' }, async (message) => {
  try {
    const parsed = parseAreact(sessionEnv(message.id).AREACT)
    if (!parsed) return
    const key = message.message && message.message.key
    if (!key || !key.id || key.fromMe || message.fromMe) return
    if (
      !message.jid ||
      message.jid === 'status@broadcast' ||
      message.jid.endsWith('@newsletter') ||
      message.jid.endsWith('@broadcast')
    )
      return
    if (!message.participant || String(message.participant).startsWith('0@')) return
    if (parsed.scope === 'p' && message.isGroup) return
    if (parsed.scope === 'g' && !message.isGroup) return
    if (
      [
        'reactionMessage',
        'pollUpdateMessage',
        'protocolMessage',
        'senderKeyDistributionMessage',
        'messageContextInfo',
        'keepInChatMessage',
        'pinInChatMessage',
      ].includes(message.type)
    )
      return
    const dedupe = `${message.id}:${message.jid}:${key.id}`
    if (reactedRecently.has(dedupe)) return
    reactedRecently.add(dedupe)
    if (reactedRecently.size > 1000) reactedRecently.delete(reactedRecently.values().next().value)
    const emoji = parsed.emojis[Math.floor(Math.random() * parsed.emojis.length)]
    await message.send({ text: emoji, key }, {}, 'react')
  } catch (e) {
    // never let auto-react break message handling
  }
})

// content from replied media or plain text, shared by chstatus/gstatusall
const statusContent = async (message, text) => {
  const quoted = message.reply_message
  if (quoted && (quoted.image || quoted.video || quoted.audio || quoted.sticker)) {
    const buffer = await quoted.downloadMediaMessage()
    if (!buffer || !buffer.length) return null
    if (quoted.sticker) return { sticker: buffer }
    if (quoted.image) return { image: buffer, caption: text || quoted.text || '' }
    if (quoted.video) return { video: buffer, caption: text || quoted.text || '' }
    const audio = { audio: buffer, mimetype: quoted.mimetype || 'audio/mpeg' }
    if (quoted.ptt) {
      audio.ptt = true
      if (quoted.seconds) audio.seconds = quoted.seconds
    }
    return audio
  }
  return text ? { text } : null
}

// a channel link (query string and all), a newsletter JID, or nothing
const channelInviteCode = (value) => {
  const text = String(value || '').trim()
  const parsed = parseNewsLetterJId(text.split(/[?#]/)[0])
  if (parsed) return parsed.channelId
  const found = text.match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)/i)
  return found ? found[1] : null
}
const looksLikeChannel = (value) =>
  /@newsletter\s*$/.test(String(value || '')) || !!channelInviteCode(value)

const resolveChannelJid = async (message, input) => {
  const value = (input || '').trim()
  if (value) {
    // an explicit target that does not resolve is an error, never a silent
    // post to the default channel
    if (/^\d+@newsletter$/.test(value)) return value
    const code = channelInviteCode(value)
    if (code && message.client.newsletterMetadata) {
      const meta = await message.client.newsletterMetadata('invite', code).catch(() => null)
      if (meta && meta.id) return meta.id
    }
    return null
  }
  const envJid = (sessionEnv(message.id).CHANNEL_JID || '').trim()
  return /^\d+@newsletter$/.test(envJid) ? envJid : null
}

bot(
  {
    pattern: 'chstatus ?(.*)',
    desc: 'Post channel status (text or reply to photo/video/audio/sticker)',
    type: 'whatsapp',
  },
  async (message, match) => {
    if (!message.client.sendChannelStatus) {
      return await message.send('Channel status needs DexBaileys 1.11+, update the bot first.')
    }
    // ".chstatus <channel link or JID> | <text>" or just ".chstatus <text>".
    // A "|" inside ordinary status text is text, not a target separator.
    let target = ''
    let text = (match || '').trim()
    if (text.includes('|')) {
      const [left, ...rest] = text.split('|')
      if (looksLikeChannel(left)) {
        target = left.trim()
        text = rest.join('|').trim()
      }
    } else if (looksLikeChannel(text)) {
      target = text
      text = ''
    }
    try {
      const channelJid = await resolveChannelJid(message, target)
      if (!channelJid) {
        return await message.send(
          target
            ? 'Ye channel link/JID samajh nahi aaya, status nahi bheja.'
            : 'Channel nahi mila. Usage:\nchstatus <text> (CHANNEL_JID variable set ho to)\nchstatus <channel link> | <text>\nPhoto/video/audio/sticker ko reply karke bhi bhej sakte ho.'
        )
      }
      const content = await statusContent(message, text)
      if (!content) return await message.send('Text likho, ya photo/video/audio/sticker ko reply karo.')
      const result = await message.client.sendChannelStatus(channelJid, content)
      if (result && result.ok) return await message.send('✅ Channel status lag gaya.')
      const reason = (result && (result.error || result.code)) || 'WhatsApp ne jawab nahi diya'
      return await message.send(`❌ Channel status nahi laga: ${reason}`)
    } catch (e) {
      return await message.send(`❌ Channel status nahi laga: ${String((e && e.message) || e).slice(0, 200)}`)
    }
  }
)

bot(
  {
    pattern: 'gstatusall ?(.*)',
    desc: 'Post group status in all groups (text or reply to photo/video/audio/sticker)',
    type: 'group',
  },
  async (message, match) => {
    if (!message.client.postGroupStatus) {
      return await message.send('Group status needs DexBaileys 1.11+, update the bot first.')
    }
    try {
      const content = await statusContent(message, (match || '').trim())
      if (!content) {
        return await message.send('Usage: gstatusall <text>\nYa photo/video/audio/sticker ko reply karke gstatusall bhejo.')
      }
      await message.send('Sab groups me status bhej raha hoon, thoda time lagega...')
      // postGroupStatus refuses more than 50 groups in one call, so a big
      // account used to fail completely; go in chunks of 50 instead
      let results
      const fetchAll = message.client.groupFetchAllParticipating
      if (typeof fetchAll === 'function') {
        const jids = Object.keys((await fetchAll.call(message.client)) || {})
        if (!jids.length) return await message.send('Koi group nahi mila, status kahin nahi gaya.')
        results = []
        for (let i = 0; i < jids.length; i += 50) {
          results.push(...(await message.client.postGroupStatus(jids.slice(i, i + 50), content)))
        }
      } else {
        results = await message.client.postGroupStatus('all', content, { max: 500 })
      }
      const ok = results.filter((r) => r.ok).length
      const failed = results.filter((r) => !r.ok)
      let msg = `✅ Group status: ${ok}/${results.length} groups me lag gaya.`
      if (failed.length && message.client.describeGroupStatusResult) {
        msg += '\n\nNahi laga:\n' + failed.slice(0, 10).map((r) => '• ' + message.client.describeGroupStatusResult(r)).join('\n')
        if (failed.length > 10) msg += `\n...aur ${failed.length - 10} groups`
      }
      return await message.send(msg)
    } catch (e) {
      return await message.send(`❌ Group status nahi gaya: ${String((e && e.message) || e).slice(0, 200)}`)
    }
  }
)

bot(
  {
    pattern: 'buttons ?(.*)',
    desc: 'Send button message: buttons <text> | <btn1>,<btn2>',
    type: 'whatsapp',
  },
  async (message, match) => {
    if (!message.client.sendButtons) {
      return await message.send('Buttons need DexBaileys 1.10+, update the bot first.')
    }
    // split on the LAST "|" so a "|" inside the text survives
    const raw = match || ''
    const cut = raw.lastIndexOf('|')
    const text = (cut === -1 ? '' : raw.slice(0, cut)).trim()
    const allLabels = (cut === -1 ? '' : raw.slice(cut + 1))
      .split(',')
      .map((b) => b.trim())
      .filter(Boolean)
    const labels = allLabels.slice(0, 3)
    if (!text || !labels.length) {
      return await message.send('Usage: buttons <text> | <button1>,<button2>\nExample: buttons Kya chahiye? | Menu,Ping')
    }
    try {
      const seen = new Map()
      const res = await message.client.sendButtons(message.jid, {
        text,
        footer: 'CODEX MD',
        buttons: labels.map((label) => {
          const n = (seen.get(label) || 0) + 1
          seen.set(label, n)
          return { id: n === 1 ? label : `${label}-${n}`, text: label }
        }),
      })
      if (res && res.sentAs === 'text') {
        await message.send('(Buttons nahi bane, numbered list bhej di hai.)')
      }
      if (allLabels.length > labels.length) {
        await message.send(`(Sirf pehle 3 buttons bheje, baaki ${allLabels.length - labels.length} chhod diye.)`)
      }
    } catch (e) {
      return await message.send(`❌ Buttons nahi gaye: ${String((e && e.message) || e).slice(0, 200)}`)
    }
  }
)
