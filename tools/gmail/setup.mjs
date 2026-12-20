// One-time authorization on the sender's own computer. Never run this tool on Render.
import { OAuth2Client } from 'google-auth-library'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { pathToFileURL } from 'node:url'

const sendScope = 'https://www.googleapis.com/auth/gmail.send'
const random = () => randomBytes(32).toString('base64url')
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

export async function startSetup(installed, sender, makeClient = options => new OAuth2Client(options)) {
  if (!installed?.client_id || !installed.client_secret || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sender)) {
    throw new Error('Expected a Desktop client file and a sender address')
  }
  const state = random()
  const startPath = '/begin/' + random()
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const redirectUri = origin + '/oauth2callback'
  const client = makeClient({
    clientId: installed.client_id, clientSecret: installed.client_secret, redirectUri
  })
  const { codeVerifier, codeChallenge } = await client.generateCodeVerifierAsync()
  const authorization = client.generateAuthUrl({
    scope: [sendScope], login_hint: sender, state, access_type: 'offline', prompt: 'consent',
    code_challenge_method: 'S256', code_challenge: codeChallenge
  })
  let used = false
  const close = () => {
    clearTimeout(timeout)
    server.close()
  }
  const timeout = setTimeout(close, 300000)
  server.on('request', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'")
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    if (req.method !== 'GET' || 'http://' + req.headers.host !== origin || used) {
      return res.writeHead(403).end('Unavailable')
    }
    if (req.url === startPath) return res.writeHead(302, { Location: authorization }).end()
    if (!req.url.startsWith('/oauth2callback?')) return res.writeHead(404).end()
    const params = new URL(req.url, origin).searchParams
    if (params.get('state') !== state) return res.writeHead(403).end('Unrecognized request')
    used = true
    try {
      const code = params.get('code')
      if (!code || params.has('error')) throw new Error()
      const { tokens } = await client.getToken({ code, codeVerifier, redirect_uri: redirectUri })
      if (!tokens.refresh_token || (tokens.scope && !tokens.scope.split(' ').includes(sendScope))) {
        throw new Error()
      }
      const fields = {
        GMAIL_SENDER: sender, GMAIL_CLIENT_ID: installed.client_id,
        GMAIL_CLIENT_SECRET: installed.client_secret, GMAIL_REFRESH_TOKEN: tokens.refresh_token
      }
      const rows = Object.entries(fields).map(([key, value]) =>
        '<p><label>' + key + '<br><textarea rows="3" cols="76" readonly spellcheck="false">' +
        escape(value) + '</textarea></label></p>').join('')
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(
        '<!doctype html><meta charset="utf-8"><title>MediBook Gmail setup</title>' +
        '<h1>Private MediBook settings</h1><p>Save these fields in your password manager or private backend settings. ' +
        'Do not share this page. Close the tab when done. Reloading will not show the values again.</p>' + rows)
    } catch {
      res.writeHead(400).end('Authorization did not complete. Check the sender, client and consent settings, then restart the tool.')
    } finally {
      close()
    }
  })
  return { url: origin + startPath, close }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [file, sender] = process.argv.slice(2)
    const { installed } = JSON.parse(await readFile(file, 'utf8'))
    const { url } = await startSetup(installed, sender)
    console.log('Open the local link on this computer within five minutes and choose the matching sender account.')
    console.log(url)
  } catch {
    console.error('Run npm start -- "<path to Desktop OAuth JSON>" "<sender email>". Keep the JSON outside Git.')
    process.exitCode = 1
  }
}
