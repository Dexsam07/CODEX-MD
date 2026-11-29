const { forwardOrBroadCast, bot, lang } = require('../lib/')

bot(
  {
    pattern: 'vv ?(.*)',
    desc: 'Open a view once photo, video or voice note',
    type: 'whatsapp',
  },
  async (message) => {
    const quoted = message.reply_message
    if (!quoted || (!quoted.image && !quoted.video && !quoted.audio))
      return message.send(lang.plugins.common.reply_to_message)

    await forwardOrBroadCast(message.jid, message, { viewOnce: false })
  }
)
