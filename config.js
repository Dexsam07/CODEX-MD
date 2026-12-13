const { Sequelize } = require('sequelize')
const { existsSync } = require('fs')
const path = require('path')
const { assertValidSessionId, SESSION_ID_PREFIX } = require('./lib/sessionValidation')
const configPath = path.join(__dirname, './config.env')
const databasePath = path.join(__dirname, './database.db')
if (existsSync(configPath)) require('dotenv').config({ path: configPath })
// Google Drive backup folder name (lib default is the upstream bot's name)
process.env.BACKUP_FOLDER = process.env.BACKUP_FOLDER || 'CODEX MD'
// accept true / True / TRUE / "true" / ' true ' (phone keyboards capitalise or add spaces)
const toBool = (x) =>
  String(x === undefined || x === null ? '' : x)
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim()
    .toLowerCase() === 'true'
// The lib compares these against exact lowercase 'false', so a Railway
// variable typed as False / OFF / "false" must be normalised here or the
// feature stays on.
const cleanValue = (x) =>
  String(x === undefined || x === null ? '' : x)
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim()
const normalizeStatusView = (x) => {
  const v = cleanValue(x)
  if (!v) return 'true'
  const lower = v.toLowerCase()
  if (['false', 'off', 'null', 'undefined', 'no'].includes(lower)) return 'false'
  if (['true', 'on', 'yes'].includes(lower)) return 'true'
  return v
}
const normalizeEmojiList = (x, fallback) => {
  const v = cleanValue(x)
  if (!v) return fallback
  if (['false', 'off', 'null', 'undefined', 'no'].includes(v.toLowerCase())) return 'false'
  return v.replace(/\s+/g, '').replace(/,+/g, ',').replace(/^,|,$/g, '') || fallback
}
const normalizeAreact = (x) => {
  const v = cleanValue(x)
  if (!v) return '💚'
  if (['false', 'off', 'null', 'undefined', 'no'].includes(v.toLowerCase())) return 'false'
  const tokens = v.split(/\s+/)
  const scope = ['p', 'g'].includes((tokens[0] || '').toLowerCase())
    ? tokens.shift().toLowerCase() + ' '
    : ''
  return scope + normalizeEmojiList(tokens.join(' '), '💚')
}
const DATABASE_URL =
  process.env.DATABASE_URL === undefined ? databasePath : process.env.DATABASE_URL
const normalizeMode = (raw) => {
  const m = String(raw || 'false')
    .trim()
    .toLowerCase()
  if (m === 'true' || m === 'both') return 'both'
  if (m === 'only' || m === 'api') return 'api'
  return 'bot'
}
const MODE = normalizeMode(process.env.API_MODE)
const SESSION_ID = assertValidSessionId(process.env.SESSION_ID)
module.exports = {
  VERSION: require('./package.json').version,
  SESSION_ID,
  SESSION_ID_PREFIX,
  DATABASE:
    DATABASE_URL === databasePath
      ? new Sequelize({
        dialect: 'sqlite',
        storage: DATABASE_URL,
        logging: false,
        retry: {
          max: 10,
        },
        pool: {
          max: 5,
          min: 0,
          acquire: 30000,
          idle: 10000,
        },
        dialectOptions: {
          busyTimeout: 10000,
        },
        hooks: {
          afterConnect: (conn) => {
            conn.run('PRAGMA synchronous = NORMAL;')
            conn.run('PRAGMA busy_timeout = 10000;')
          },
        },
      })
      : new Sequelize(DATABASE_URL, {
        dialect: 'postgres',
        protocol: 'postgres',
        dialectOptions: {
          ssl: { require: true, rejectUnauthorized: false },
          keepAlive: true,
        },
        logging: false,
        retry: { max: 10 },
        pool: {
          max: 5,
          min: 0,
          acquire: 30000,
          idle: 10000,
          evict: 10000,
        },
      }),
  PREFIX: (process.env.PREFIX || '^[.,!]').trim(),
  SUDO: process.env.SUDO || '',
  HEROKU_APP_NAME: process.env.HEROKU_APP_NAME,
  HEROKU_API_KEY: process.env.HEROKU_API_KEY,
  BRANCH: 'master',
  STICKER_PACKNAME: process.env.STICKER_PACKNAME || '❤️, dex',
  ALWAYS_ONLINE: process.env.ALWAYS_ONLINE,
  LOG_MSG: process.env.LOG_MSG || 'false',
  RMBG_KEY: process.env.RMBG_KEY || 'null',
  BAILEYS_LOG_LVL: process.env.BAILEYS_LOG_LVL || 'silent',
  LANG: (process.env.LANGUAG || 'en').toLowerCase(),
  WARN_LIMIT: process.env.WARN_LIMIT || 3,
  FORCE_LOGOUT: process.env.FORCE_LOGOUT || 'false',
  BRAINSHOP: process.env.BRAINSHOP || '159501,6pq8dPiYt7PdqHz3',
  DISABLE_BOT: process.env.DISABLE_BOT || 'null',
  ANTILINK_MSG: process.env.ANTILINK_MSG || '_Antilink Detected &mention kicked_',
  ANTISPAM_MSG: process.env.ANTISPAM_MSG || '_Antispam Detected &mention kicked_',
  ANTIWORDS_MSG: process.env.ANTIWORDS_MSG || '_AntiWord Detected &mention kicked_',
  ANTIWORDS: process.env.ANTIWORDS || 'word',
  MENTION: process.env.MENTION || '',
  MAX_UPLOAD: process.env.MAX_UPLOAD || 230,
  REJECT_CALL: process.env.REJECT_CALL,
  VPS: toBool(process.env.VPS),
  // status seen + react default ON so a Railway restart/redeploy (no DATABASE_URL)
  // does not silently turn them off; set the Railway variable to 'false' to disable
  AUTO_STATUS_VIEW: normalizeStatusView(process.env.AUTO_STATUS_VIEW),
  STATUS_VIEW_EMOJI: normalizeEmojiList(process.env.STATUS_VIEW_EMOJI, '💚'),
  // message auto-react: emoji list, 'p' = DM only, 'g' = group only, 'false' = off
  AREACT: normalizeAreact(process.env.AREACT),
  // default channel for .chstatus (newsletter JID), optional
  CHANNEL_JID: (process.env.CHANNEL_JID || '').trim(),
  // menu photo: empty = built-in default photo, 'off' = text only,
  // otherwise an https image URL (see .setmenu)
  MENU_IMAGE: cleanValue(process.env.MENU_IMAGE),
  SEND_READ: process.env.SEND_READ,
  KOYEB: toBool(process.env.KOYEB),
  KOYEB_NAME: (process.env.KOYEB_NAME || '').trim(),
  KOYEB_API: (process.env.KOYEB_API || '').trim(),
  AJOIN: process.env.AJOIN || 'false',
  GPT: (process.env.GPT || 'free').trim(),
  MODEL: (process.env.MODEL || 'gpt-3.5-turbo').trim(),
  APPROVE: (process.env.APPROVE || '').trim(),
  ANTI_DELETE: (process.env.ANTI_DELETE || 'null').trim(),
  PERSONAL_MESSAGE: (process.env.PERSONAL_MESSAGE || 'null').trim(),
  DISABLE_START_MESSAGE: process.env.DISABLE_START_MESSAGE || 'false',
  ANTI_BOT: (process.env.ANTI_BOT || 'off').trim(),
  ANTI_BOT_MESSAGE: process.env.ANTI_BOT_MESSAGE || '&mention removed',
  WARN_MESSAGE:
    process.env.WARN_MESSAGE ||
    '⚠️WARNING⚠️\n*User :* &mention\n*Warn :* &warn\n*Remaining :* &remaining',
  WARN_RESET_MESSAGE:
    process.env.WARN_RESET_MESSAGE || `WARN RESET\nUser : &mention\nRemaining : &remaining`,
  WARN_KICK_MESSAGE: process.env.WARN_KICK_MESSAGE || '&mention kicked',
  TRUECALLER: process.env.TRUECALLER,
  DELETE_TYPE: (process.env.DELETE_TYPE || '').trim(),
  LIST_TYPE: (process.env.LIST_TYPE || 'text').trim(),
  BING_COOKIE: (process.env.BING_COOKIE || '').trim(),
  GEMINI_API_KEY: (process.env.GEMINI_API_KEY || '').trim(),
  GEMINI_MODEL: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),
  GROUP_ADMINS: process.env.GROUP_ADMINS || '',
  RENDER_NAME: (process.env.RENDER_NAME || '').trim(),
  RENDER_API_KEY: (process.env.RENDER_API_KEY || '').trim(),
  TIMEZONE: process.env.TIMEZONE,
  CMD_REACTION: process.env.CMD_REACTION || 'true',
  AUTO_UPDATE: process.env.AUTO_UPDATE || 'true',
  WHITE_LIST: process.env.WHITE_LIST || '',
  BOT_LANG: process.env.BOT_LANG || 'en',
  YT_COOKIE: process.env.YT_COOKIE,
  GROQ_MODEL: (process.env.GROQ_MODEL || 'openai/gpt-oss-120b').trim(),
  GROQ_API_KEY: (process.env.GROQ_API_KEY || '').trim(),
  OPENROUTER_API_KEY: (process.env.OPENROUTER_API_KEY || '').trim(),
  OPENROUTER_MODEL: (process.env.OPENROUTER_MODEL || 'openai/gpt-oss-20b:free').trim(),
  MODE,
  API_ENABLED: MODE !== 'bot',
  BOT_ENABLED: MODE !== 'api',
  API_KEY: (process.env.API_KEY || '').trim(),
  API_WEBHOOK_URL: (process.env.API_WEBHOOK_URL || '').trim(),
  API_PUBLIC_URL: (process.env.API_PUBLIC_URL || '').trim(),
}
