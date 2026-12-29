'use strict'

const { describe, test } = require('node:test')
const { Readable } = require('node:stream')
const zlib = require('node:zlib')
const Fastify = require('fastify')
const compressPlugin = require('../index')

const payload = 'hello world '.repeat(200)

const senders = {
  'the global hook': { global: true, send: (reply, body) => reply.send(body) },
  'reply.compress()': { global: false, send: (reply, body) => reply.compress(body) }
}

async function request (sender, { headers, options, prepare = (reply) => reply.type('text/plain'), body = () => payload } = {}) {
  const fastify = Fastify()
  await fastify.register(compressPlugin, { global: sender.global, ...options })
  fastify.get('/', (_request, reply) => {
    prepare(reply)
    sender.send(reply, body())
  })
  return fastify.inject({ url: '/', method: 'GET', headers })
}

for (const [name, sender] of Object.entries(senders)) {
  describe(`Using ${name}, an uncompressed response should have \`Vary\` when another request would get it compressed :`, async () => {
    const requests = {
      'without an `Accept-Encoding` header': {},
      'when `Accept-Encoding` is `identity`': { 'accept-encoding': 'identity' },
      'when `Accept-Encoding` has no supported encoding': { 'accept-encoding': 'compress' },
      'with an `x-no-compression` header': { 'accept-encoding': 'gzip', 'x-no-compression': 'true' }
    }
    for (const [when, headers] of Object.entries(requests)) {
      test(when, async (t) => {
        const response = await request(sender, { headers })
        t.assert.equal(response.headers['content-encoding'], undefined)
        t.assert.equal(response.headers.vary, 'accept-encoding')
        t.assert.equal(response.payload, payload)
      })
    }

    test('when the payload is a stream', async (t) => {
      const response = await request(sender, { body: () => Readable.from([Buffer.from(payload)]) })
      t.assert.equal(response.headers['content-encoding'], undefined)
      t.assert.equal(response.headers.vary, 'accept-encoding')
      t.assert.equal(response.payload, payload)
    })

    test('when `onUnsupportedEncoding` answers', async (t) => {
      const response = await request(sender, {
        headers: { 'accept-encoding': 'compress' },
        options: {
          onUnsupportedEncoding: (_encoding, _request, reply) => {
            reply.code(406)
            return 'not supported'
          }
        }
      })
      t.assert.equal(response.statusCode, 406)
      t.assert.equal(response.headers.vary, 'accept-encoding')
    })

    test('when `inflateIfDeflated` inflates the payload', async (t) => {
      const response = await request(sender, {
        options: { inflateIfDeflated: true, threshold: 0 },
        body: () => zlib.gzipSync(payload)
      })
      t.assert.equal(response.headers.vary, 'accept-encoding')
      t.assert.equal(response.payload, payload)
    })

    test('and keep the values that are already there', async (t) => {
      const response = await request(sender, {
        prepare: (reply) => reply.type('text/plain').header('vary', 'origin')
      })
      t.assert.equal(response.headers.vary, 'origin, accept-encoding')
    })
  })

  describe(`Using ${name}, a response that is never compressed should not have \`Vary\` :`, async () => {
    test('when the content type is not compressible', async (t) => {
      const response = await request(sender, { prepare: (reply) => reply.type('image/png') })
      t.assert.equal(response.headers.vary, undefined)
    })

    test('when the payload is smaller than `threshold`', async (t) => {
      const response = await request(sender, { body: () => 'hello world' })
      t.assert.equal(response.headers.vary, undefined)
    })

    test('when a stream declares a `Content-Length` below `threshold`', async (t) => {
      const response = await request(sender, {
        prepare: (reply) => reply.type('text/plain').header('content-length', 11),
        body: () => Readable.from([Buffer.from('hello world')])
      })
      t.assert.equal(response.headers.vary, undefined)
    })

    test('when `respectNoTransform` applies', async (t) => {
      const response = await request(sender, {
        options: { respectNoTransform: true },
        prepare: (reply) => reply.type('text/plain').header('cache-control', 'no-transform')
      })
      t.assert.equal(response.headers.vary, undefined)
    })
  })
}

test('Partial content should not have `Vary`, because the global hook never compresses it', async (t) => {
  const response = await request(senders['the global hook'], {
    prepare: (reply) => reply.type('text/plain').code(206).header('content-range', 'bytes 0-2399/5000')
  })
  t.assert.equal(response.headers.vary, undefined)
})
