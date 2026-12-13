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

// AREACT value: 'false' = off | '💚,🔥' = all chats | 'p 💚' = DM only | 'g 💚' = group only
const parseAreact = (value) => {
  if (isOff(value)) return null
  const tokens = String(value).trim().split(/\s+/)
  let scope = 'all'
  if (tokens[0] === 'p' || tokens[0] === 'g') scope = tokens.shift()
  const emojis = tokens.join('').split(',').map((e) => e.trim()).filter(Boolean)
  if (!emojis.length) return null
  return { scope, emojis }
}
const areactInfo = (id) => {
  const parsed = parseAreact(sessionEnv(id).AREACT)
  if (!parsed) return '*Auto react :* off'
  const where = parsed.scope === 'p' ? 'DM only' : parsed.scope === 'g' ? 'group only' : 'all chats'
  return `*Auto react :* ${parsed.emojis.join(',')} (${where})`
}

bot(
  {
    pattern: 'autoreact ?(.*)',
    desc: 'Auto react to incoming messages: autoreact on/off/p/g or emoji list',
    type: 'whatsapp',
  },
  async (message, match) => {
    match = (match || '').trim()
    if (!match) {
      return await message.send(
        `${areactInfo(message.id)}\n\nUsage:\nautoreact on | autoreact off\nautoreact 💚,🔥\nautoreact p 💚 (DM only)\nautoreact g 💚 (group only)`
      )
    }
    const lower = match.toLowerCase()
    if (lower === 'off' || lower === 'false') {
      await setVar({ AREACT: 'false' }, message.id)
    } else if (lower === 'on' || lower === 'true') {
      await setVar({ AREACT: '💚' }, message.id)
    } else {
      // keep scope token, strip spaces inside the emoji list
      const tokens = match.split(/\s+/)
      const scope = tokens[0] === 'p' || tokens[0] === 'g' ? tokens.shift() + ' ' : ''
      const emojis = tokens.join('').replace(/\s+/g, '')
      if (!emojis) return await message.send('Usage: autoreact 💚,🔥 | autoreact p 💚 | autoreact off')
      await setVar({ AREACT: scope + emojis }, message.id)
    }
    return await message.send(areactInfo(message.id))
  }
)

// incoming messages only (fromMe: false); reacts when AREACT is set
bot({ on: 'text', fromMe: false, type: 'autoreact' }, async (message) => {
  try {
    const parsed = parseAreact(sessionEnv(message.id).AREACT)
    if (!parsed) return
    if (!message.jid || message.jid === 'status@broadcast' || message.jid.endsWith('@newsletter')) return
    if (parsed.scope === 'p' && message.isGroup) return
    if (parsed.scope === 'g' && !message.isGroup) return
    if (['reactionMessage', 'pollUpdateMessage', 'protocolMessage'].includes(message.type)) return
    const key = message.message && message.message.key
    if (!key || !key.id) return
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
    return { audio: buffer, mimetype: quoted.mimetype || 'audio/mpeg' }
  }
  return text ? { text } : null
}

const resolveChannelJid = async (message, input) => {
  const value = (input || '').trim()
  if (value.endsWith('@newsletter')) return value
  const parsed = value && parseNewsLetterJId(value)
  if (parsed && message.client.newsletterMetadata) {
    const meta = await message.client.newsletterMetadata('invite', parsed.channelId).catch(() => null)
    if (meta && meta.id) return meta.id
  }
  const envJid = (sessionEnv(message.id).CHANNEL_JID || '').trim()
  return envJid.endsWith('@newsletter') ? envJid : null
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
    // ".chstatus <channel link or JID> | <text>" or just ".chstatus <text>"
    let target = ''
    let text = (match || '').trim()
    if (text.includes('|')) {
      const [left, ...rest] = text.split('|')
      target = left.trim()
      text = rest.join('|').trim()
    } else if (text.endsWith('@newsletter') || parseNewsLetterJId(text)) {
      target = text
      text = ''
    }
    const channelJid = await resolveChannelJid(message, target)
    if (!channelJid) {
      return await message.send(
        'Channel nahi mila. Usage:\nchstatus <text> (CHANNEL_JID variable set ho to)\nchstatus <channel link> | <text>\nPhoto/video/audio/sticker ko reply karke bhi bhej sakte ho.'
      )
    }
    const content = await statusContent(message, text)
    if (!content) return await message.send('Text likho, ya photo/video/audio/sticker ko reply karo.')
    const result = await message.client.sendChannelStatus(channelJid, content)
    if (result && result.ok) return await message.send('✅ Channel status lag gaya.')
    const reason = (result && (result.error || result.code)) || 'WhatsApp ne jawab nahi diya'
    return await message.send(`❌ Channel status nahi laga: ${reason}`)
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
    const content = await statusContent(message, (match || '').trim())
    if (!content) {
      return await message.send('Usage: gstatusall <text>\nYa photo/video/audio/sticker ko reply karke gstatusall bhejo.')
    }
    await message.send('Sab groups me status bhej raha hoon, thoda time lagega...')
    const results = await message.client.postGroupStatus('all', content)
    const ok = results.filter((r) => r.ok).length
    const failed = results.filter((r) => !r.ok)
    let msg = `✅ Group status: ${ok}/${results.length} groups me lag gaya.`
    if (failed.length && message.client.describeGroupStatusResult) {
      msg += '\n\nNahi laga:\n' + failed.slice(0, 10).map((r) => '• ' + message.client.describeGroupStatusResult(r)).join('\n')
      if (failed.length > 10) msg += `\n...aur ${failed.length - 10} groups`
    }
    return await message.send(msg)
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
    const [textPart, buttonsPart] = (match || '').split('|')
    const text = (textPart || '').trim()
    const labels = (buttonsPart || '').split(',').map((b) => b.trim()).filter(Boolean).slice(0, 3)
    if (!text || !labels.length) {
      return await message.send('Usage: buttons <text> | <button1>,<button2>\nExample: buttons Kya chahiye? | Menu,Ping')
    }
    const res = await message.client.sendButtons(message.jid, {
      text,
      footer: 'CODEX MD',
      buttons: labels.map((label) => ({ id: label, text: label })),
    })
    if (res && res.sentAs === 'text') {
      await message.send('(Buttons nahi bane, numbered list bhej di hai.)')
    }
  }
)
