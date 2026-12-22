'use strict'

const { describe, test } = require('node:test')
const zlib = require('node:zlib')
const { randomBytes } = require('node:crypto')
const { Readable } = require('node:stream')
const Fastify = require('fastify')
const compressPlugin = require('../index')

// The default `syncThreshold` is derived from host parallelism, so the tests below pin it
// explicitly: `syncThreshold` well above the payload size exercises the buffered path in
// `compressPayloadSync()`, and `syncThreshold: 0` forces the streaming path in `zipStream()`.
const syncThreshold = 32768

const text = 'the quick brown fox jumps over the lazy dog '.repeat(94)
const original = randomBytes(4096)

// Each of these sends a payload in one of the ways the plugin can receive it
const senders = {
  'the buffered path of the onSend hook': {
    options: { global: true, syncThreshold },
    send: (reply, payload) => reply.send(payload)
  },
  'the streaming path of the onSend hook': {
    options: { global: true, syncThreshold: 0 },
    send: (reply, payload) => reply.send(Readable.from([payload]))
  },
  'the buffered path of reply.compress()': {
    options: { global: false, syncThreshold },
    send: (reply, payload) => reply.compress(payload)
  },
  'the streaming path of reply.compress()': {
    options: { global: false, syncThreshold: 0 },
    send: (reply, payload) => reply.compress(Readable.from([payload]))
  }
}

async function request (options, handler, acceptEncoding) {
  const fastify = Fastify()
  await fastify.register(compressPlugin, options)
  fastify.get('/', handler)

  return fastify.inject({
    url: '/',
    method: 'GET',
    headers: { 'accept-encoding': acceptEncoding }
  })
}

// https://github.com/fastify/fastify-compress/issues/347
describe('A payload is compressed whatever its first bytes are :', async () => {
  // Uncompressed payloads that nevertheless start like a compressed one: 0x78 0x9c is the
  // most common zlib header, `80` is a valid one too, and 0x1f 0x8b 0x08 opens a gzip file
  const lookalikes = {
    'a Buffer starting with a zlib header': Buffer.concat([Buffer.from([0x78, 0x9c]), Buffer.from(text)]),
    'a Buffer starting with a gzip header': Buffer.concat([Buffer.from([0x1f, 0x8b, 0x08]), Buffer.from(text)]),
    'a Buffer starting with `80`': Buffer.from('80' + text),
    'a string starting with `80`': '80' + text
  }

  for (const [senderName, { options, send }] of Object.entries(senders)) {
    for (const [payloadName, payload] of Object.entries(lookalikes)) {
      // strings are buffered payloads, they are not sent as a stream chunk here
      if (typeof payload === 'string' && senderName.includes('streaming')) continue

      test(`${payloadName}, on ${senderName}`, async (t) => {
        t.plan(3)

        const response = await request(options, (_request, reply) => {
          send(reply.type('application/octet-stream'), payload)
        }, 'gzip')

        t.assert.equal(response.headers['content-encoding'], 'gzip')
        t.assert.equal(response.headers.vary, 'accept-encoding')
        t.assert.deepEqual(zlib.gunzipSync(response.rawPayload), Buffer.from(payload))
      })
    }
  }

  test('a string starting with `80`, streamed because it is above `syncThreshold`', async (t) => {
    t.plan(2)

    const payload = lookalikes['a string starting with `80`']
    const response = await request({ global: true, syncThreshold: 0 }, (_request, reply) => {
      reply.type('text/plain').send(payload)
    }, 'gzip')

    t.assert.equal(response.headers['content-encoding'], 'gzip')
    t.assert.equal(zlib.gunzipSync(response.rawPayload).toString(), payload)
  })
})

describe('A compressed payload that does not declare its encoding is compressed again :', async () => {
  const gzipped = zlib.gzipSync(original)

  for (const [senderName, { options, send }] of Object.entries(senders)) {
    test(`on ${senderName}`, async (t) => {
      t.plan(2)

      const response = await request(options, (_request, reply) => {
        send(reply.type('application/octet-stream'), gzipped)
      }, 'br')

      // the client decodes the one encoding that is declared, and gets the gzip file
      t.assert.equal(response.headers['content-encoding'], 'br')
      t.assert.deepEqual(zlib.brotliDecompressSync(response.rawPayload), gzipped)
    })
  }
})

describe('A payload that declares its encoding is sent as is :', async () => {
  const payloads = {
    gzip: zlib.gzipSync(original),
    deflate: zlib.deflateSync(original),
    br: zlib.brotliCompressSync(original)
  }

  for (const [senderName, { options, send }] of Object.entries(senders)) {
    for (const [encoding, payload] of Object.entries(payloads)) {
      test(`${encoding} on ${senderName}`, async (t) => {
        t.plan(3)

        // the client prefers another encoding than the one of the payload
        const response = await request(options, (_request, reply) => {
          send(reply.type('application/octet-stream').header('content-encoding', encoding), payload)
        }, encoding === 'br' ? 'gzip, br;q=0.5' : 'br, gzip;q=0.5, deflate;q=0.5')

        t.assert.equal(response.headers['content-encoding'], encoding)
        t.assert.equal(response.headers.vary, undefined)
        t.assert.deepEqual(response.rawPayload, payload)
      })
    }
  }
})
