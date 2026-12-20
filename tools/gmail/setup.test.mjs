import { OAuth2Client } from 'google-auth-library'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startSetup } from './setup.mjs'

const fixture = { client_id: 'fixture', client_secret: 'secret&fixture' }
const sender = 'sender@example.invalid'
const scope = 'https://www.googleapis.com/auth/gmail.send'

test('offline, send-only consent, local state check, successful private callback', async t => {
  let exchange
  const local = await startSetup(fixture, sender, options => {
    const client = new OAuth2Client(options)
    client.getToken = async request => {
      exchange = request
      return { tokens: { scope, refresh_token: 'fixture-token' } }
    }
    return client
  })
  t.after(local.close)
  const login = await fetch(local.url, { redirect: 'manual' })
  assert.equal(login.status, 302)
  const auth = new URL(login.headers.get('location'))
  const args = auth.searchParams
  assert.equal(auth.hostname, 'accounts.google.com')
  assert.equal(args.get('scope'), scope)
  assert.equal(args.get('access_type'), 'offline')
  assert.equal(args.get('code_challenge_method'), 'S256')
  assert.equal(args.get('login_hint'), sender)
  const callback = new URL(args.get('redirect_uri'))
  assert.equal(callback.hostname, '127.0.0.1')
  callback.searchParams.set('code', 'test-code')
  assert.equal((await fetch(callback)).status, 403)
  assert.equal(exchange, undefined)
  callback.searchParams.set('state', args.get('state'))
  const response = await fetch(callback)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.ok(exchange.codeVerifier)
  const page = await response.text()
  assert.ok(page.includes('secret&amp;fixture') && page.includes('fixture-token'))
})

test('consent denial does not exchange a code or expose settings', async t => {
  const local = await startSetup(fixture, sender)
  t.after(local.close)
  const login = await fetch(local.url, { redirect: 'manual' })
  const args = new URL(login.headers.get('location')).searchParams
  const callback = new URL(args.get('redirect_uri'))
  callback.searchParams.set('state', args.get('state'))
  callback.searchParams.set('error', 'access_denied')
  const response = await fetch(callback)
  assert.equal(response.status, 400)
  assert.ok(!(await response.text()).includes('GMAIL_CLIENT_SECRET'))
})

test('requires a desktop client', async () => {
  await assert.rejects(startSetup(undefined, sender), /Desktop client/)
})
