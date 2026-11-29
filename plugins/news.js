const { bot, generateList, getJson } = require('../lib/')

// Malayalam Google News RSS via rss2json (no key, no new dependency).
// Old host shyam-session.zone.id is dead, so .news fetched nothing.
const FEED_URL =
  'https://api.rss2json.com/v1/api.json?rss_url=' +
  encodeURIComponent('https://news.google.com/rss?hl=ml&gl=IN&ceid=IN:ml')

bot(
  {
    pattern: 'news ?(.*)',
    desc: 'malayalam news',
    type: 'misc',
  },
  async (message, match) => {
    const { items } = await getJson(FEED_URL)
    if (!items || !items.length)
      return await message.send('News nahi mila, dobara try karo', { quoted: message.data })
    if (!match) {
      const list = generateList(
        items.map(({ title, link, pubDate }, i) => ({
          _id: `🆔 &id\n`,
          text: `🗞${title}${pubDate ? `\n🕒${pubDate}` : ''}\n`,
          id: `news ${i}`,
        })),
        'Malayalam News',
        message.jid,
        message.participant,
        message.id
      )

      return await message.send(list.message, {}, list.type)
    }
    // Tapping a headline sends `news <index>`; old links still work by URL match.
    const item = /^\d+$/.test(match.trim())
      ? items[Number(match.trim())]
      : items.find(({ link }) => link === match)
    if (!item) return await message.send(match, { quoted: message.data })
    return await message.send(
      `🗞${item.title}${item.pubDate ? `\n🕒${item.pubDate}` : ''}\n🔗${item.link}`,
      { quoted: message.data }
    )
  }
)
