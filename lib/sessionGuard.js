'use strict'
// CODEX MD session guard (plain code, added for the DEX session site link).
//
// lib/fetch.js has a built-in retry: when any download fails, it asks
// https://levanter.onrender.com/url?url=<the same link> to fetch it instead.
// For the session link that would hand <site>/json/<SESSION_ID>/... to another person's server.
// This guard stops only that one retry. Every other request passes through untouched.
const axios = require('axios')

const isSessionRetry = (url) => /levanter\.onrender\.com\/url/i.test(url) && url.includes('/json/')

axios.interceptors.request.use((config) => {
  const url = String((config && config.url) || '')
  if (isSessionRetry(url)) throw new Error('session link is not forwarded to a proxy')
  return config
})

module.exports = { isSessionRetry }
