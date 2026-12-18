'use strict'

const { describe, test } = require('node:test')
const { createReadStream, readFile, readFileSync } = require('node:fs')
const { Readable, Writable, PassThrough } = require('node:stream')
const zlib = require('node:zlib')
const AdmZip = require('adm-zip')
const JSONStream = require('jsonstream')
const Fastify = require('fastify')
const compressPlugin = require('../index')
const { once } = require('node:events')
const { ReadableStream: WebReadableStream, Response } = globalThis

describe('When `global` is not set, it is `true` by default :', async () => {
  test('it should compress Buffer data using brotli when `Accept-Encoding` request header is `br`', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    const buf = Buffer.from('hello world')
    fastify.get('/', (_request, reply) => {
      reply.send(buf)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'br'
      }
    })
    const payload = zlib.brotliDecompressSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), buf.toString())
  })

  test('it should compress Buffer data using zstd when `Accept-Encoding` request header is `zstd`', async (t) => {
    if (typeof zlib.createZstdCompress !== 'function') {
      t.skip('zstd not supported in this Node.js version')
      return
    }
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    const buf = Buffer.from('hello world')
    fastify.get('/', (_request, reply) => {
      reply.send(buf)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'zstd'
      }
    })
    const payload = zlib.zstdDecompressSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), buf.toString())
  })

  test('it should compress Buffer data using deflate when `Accept-Encoding` request header is `deflate`', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    const buf = Buffer.from('hello world')
    fastify.get('/', (_request, reply) => {
      reply.send(buf)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    })
    const payload = zlib.inflateSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), buf.toString())
  })

  test('it should compress Buffer data using gzip when `Accept-Encoding` request header is `gzip`', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    const buf = Buffer.from('hello world')
    fastify.get('/', (_request, reply) => {
      reply.send(buf)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), buf.toString())
  })

  test('it should compress JSON data using brotli when `Accept-Encoding` request header is `br`', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    const json = { hello: 'world' }

    fastify.get('/', (_request, reply) => {
      reply.send(json)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'br'
      }
    })
    const payload = zlib.brotliDecompressSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), JSON.stringify(json))
  })

  test('it should compress JSON data using zstd when `Accept-Encoding` request header is `zstd`', async (t) => {
    if (typeof zlib.createZstdCompress !== 'function') {
      t.skip('zstd not supported in this Node.js version')
      return
    }
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    const json = { hello: 'world' }
    fastify.get('/', (_request, reply) => {
      reply.send(json)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'zstd'
      }
    })
    const payload = zlib.zstdDecompressSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), JSON.stringify(json))
  })

  test('it should compress JSON data using deflate when `Accept-Encoding` request header is `deflate`', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    const json = { hello: 'world' }

    fastify.get('/', (_request, reply) => {
      reply.send(json)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    })
    const payload = zlib.inflateSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), JSON.stringify(json))
  })

  test('it should compress JSON data using gzip when `Accept-Encoding` request header is `gzip`', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    const json = { hello: 'world' }
    fastify.get('/', (_request, reply) => {
      reply.send(json)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), JSON.stringify(json))
  })

  test('it should compress string data using brotli when `Accept-Encoding` request header is `br', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .send('hello')
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'br'
      }
    })
    const payload = zlib.brotliDecompressSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), 'hello')
  })

  test('it should compress string data using deflate when `Accept-Encoding` request header is `deflate', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress('hello')
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    })
    const payload = zlib.inflateSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), 'hello')
  })

  test('it should compress string data using gzip when `Accept-Encoding` request header is `gzip', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress('hello')
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), 'hello')
  })

  test('it should compress a Fetch API Response body', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    const body = 'hello from fetch response'
    fastify.get('/fetch-resp', (_request, reply) => {
      const resp = new Response(body, { headers: { 'content-type': 'text/plain' } })
      reply.send(resp)
    })

    const response = await fastify.inject({
      url: '/fetch-resp',
      method: 'GET',
      headers: { 'accept-encoding': 'gzip' }
    })
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), body)
  })

  test('it should preserve a Fetch API Response status and headers', async (t) => {
    t.plan(5)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    const body = 'hello from fetch response'
    fastify.get('/fetch-resp', (_request, reply) => {
      reply.send(new Response(body, {
        status: 201,
        headers: {
          'content-type': 'text/plain',
          'cache-control': 'public, max-age=120',
          'set-cookie': 'a=b; HttpOnly'
        }
      }))
    })

    const response = await fastify.inject({
      url: '/fetch-resp',
      method: 'GET',
      headers: { 'accept-encoding': 'gzip' }
    })
    t.assert.equal(response.statusCode, 201)
    t.assert.equal(response.headers['content-type'], 'text/plain')
    t.assert.equal(response.headers['cache-control'], 'public, max-age=120')
    t.assert.equal(response.headers['set-cookie'], 'a=b; HttpOnly')
    t.assert.equal(zlib.gunzipSync(response.rawPayload).toString('utf-8'), body)
  })

  test('it should not compress a Fetch API Response holding a non-compressible `Content-Type`', async (t) => {
    t.plan(2)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    const body = 'data: hello from fetch response\n\n'
    fastify.get('/fetch-resp', (_request, reply) => {
      reply.send(new Response(body, { headers: { 'content-type': 'text/event-stream' } }))
    })

    const response = await fastify.inject({
      url: '/fetch-resp',
      method: 'GET',
      headers: { 'accept-encoding': 'gzip' }
    })
    t.assert.equal(response.headers['content-encoding'], undefined)
    t.assert.equal(response.rawPayload.toString('utf-8'), body)
  })

  test('it should not compress a Fetch API Response that is already compressed', async (t) => {
    t.plan(2)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    const body = 'hello from fetch response'
    fastify.get('/fetch-resp', (_request, reply) => {
      reply.send(new Response(zlib.brotliCompressSync(body), {
        headers: {
          'content-type': 'text/plain',
          'content-encoding': 'br'
        }
      }))
    })

    const response = await fastify.inject({
      url: '/fetch-resp',
      method: 'GET',
      headers: { 'accept-encoding': 'gzip' }
    })
    t.assert.equal(response.headers['content-encoding'], 'br')
    t.assert.equal(zlib.brotliDecompressSync(response.rawPayload).toString('utf-8'), body)
  })

  test('it should not compress a partial Fetch API Response', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    const body = 'hello fr'
    fastify.get('/fetch-resp', (_request, reply) => {
      reply.send(new Response(body, {
        status: 206,
        headers: {
          'content-type': 'text/plain',
          'content-range': 'bytes 0-7/25'
        }
      }))
    })

    const response = await fastify.inject({
      url: '/fetch-resp',
      method: 'GET',
      headers: { 'accept-encoding': 'gzip' }
    })
    t.assert.equal(response.statusCode, 206)
    t.assert.equal(response.headers['content-encoding'], undefined)
    t.assert.equal(response.rawPayload.toString('utf-8'), body)
  })

  test('it should send a bodyless Fetch API Response as is', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    fastify.get('/fetch-resp', (_request, reply) => {
      reply.send(new Response(null, { status: 204, headers: { 'x-custom': 'kept' } }))
    })

    const response = await fastify.inject({
      url: '/fetch-resp',
      method: 'GET',
      headers: { 'accept-encoding': 'gzip' }
    })
    t.assert.equal(response.statusCode, 204)
    t.assert.equal(response.headers['x-custom'], 'kept')
    t.assert.equal(response.rawPayload.length, 0)
  })

  test('it should compress a Web ReadableStream body', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    const body = 'hello from web stream'
    fastify.get('/web-stream', (_request, reply) => {
      const stream = new WebReadableStream({
        start (controller) {
          controller.enqueue(Buffer.from(body))
          controller.close()
        }
      })
      reply.header('content-type', 'text/plain')
      reply.send(stream)
    })

    const response = await fastify.inject({
      url: '/web-stream',
      method: 'GET',
      headers: { 'accept-encoding': 'gzip' }
    })
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), body)
  })
})

describe('It should send compressed Stream data when `global` is `true` :', async () => {
  test('using brotli when `Accept-Encoding` request header is `br`', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'br'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.brotliDecompressSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'br')
    t.assert.equal(payload.toString('utf-8'), file)
  })

  test('using deflate when `Accept-Encoding` request header is `deflate`', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.inflateSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'deflate')
    t.assert.ok(!response.headers['content-length'], 'no content length')
    t.assert.equal(payload.toString('utf-8'), file)
  })

  test('using gzip when `Accept-Encoding` request header is `gzip`', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'gzip')
    t.assert.equal(payload.toString('utf-8'), file)
  })
})

describe('It should send compressed Buffer data when `global` is `true` :', async () => {
  test('using brotli when `Accept-Encoding` request header is `br`', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, threshold: 0 })

    const buf = Buffer.from('hello world')
    fastify.get('/', (_request, reply) => {
      reply.compress(buf)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'br'
      }
    })
    const payload = zlib.brotliDecompressSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), buf.toString())
  })

  test('using deflate when `Accept-Encoding` request header is `deflate`', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, threshold: 0 })

    const buf = Buffer.from('hello world')
    fastify.get('/', (_request, reply) => {
      reply.compress(buf)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    })
    const payload = zlib.inflateSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), buf.toString())
  })

  test('using gzip when `Accept-Encoding` request header is `gzip`', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, threshold: 0 })

    const buf = Buffer.from('hello world')
    fastify.get('/', (_request, reply) => {
      reply.compress(buf)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), buf.toString())
  })
})

describe('It should send compressed JSON data when `global` is `true` :', async () => {
  test('using brotli when `Accept-Encoding` request header is `br`', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, threshold: 0 })

    const json = { hello: 'world' }
    fastify.get('/', (_request, reply) => {
      reply.compress(json)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'br'
      }
    })
    const payload = zlib.brotliDecompressSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), JSON.stringify(json))
  })

  test('using deflate when `Accept-Encoding` request header is `deflate`', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, threshold: 0 })

    const json = { hello: 'world' }
    fastify.get('/', (_request, reply) => {
      reply.compress(json)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    })
    const payload = zlib.inflateSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), JSON.stringify(json))
  })

  test('using gzip when `Accept-Encoding` request header is `gzip`', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, threshold: 0 })

    const json = { hello: 'world' }
    fastify.get('/', (_request, reply) => {
      reply.compress(json)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), JSON.stringify(json))
  })
})

describe('It should fallback to the default `gzip` encoding compression :', async () => {
  test('when `Accept-Encoding` request header value is set to `*`', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': '*'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'gzip')
    t.assert.equal(payload.toString('utf-8'), file)
  })

  test('when `Accept-Encoding` request header value is set to multiple `*` directives', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': '*,*'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'gzip')
    t.assert.equal(payload.toString('utf-8'), file)
  })
})

describe('When a custom `zlib` option is provided, it should compress data :`', async () => {
  test('using the custom `createBrotliCompress()` method', async (t) => {
    t.plan(5)

    let usedCustom = false
    const customZlib = { createBrotliCompress: () => (usedCustom = true) && zlib.createBrotliCompress() }

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, zlib: customZlib })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'br'
      }
    })
    t.assert.equal(usedCustom, true)

    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.brotliDecompressSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'br')
    t.assert.ok(!response.headers['content-length'], 'no content length')
    t.assert.equal(payload.toString('utf-8'), file)
  })

  test('using the custom `createDeflate()` method', async (t) => {
    t.plan(5)

    let usedCustom = false
    const customZlib = { createDeflate: () => (usedCustom = true) && zlib.createDeflate() }

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, zlib: customZlib })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    })
    t.assert.equal(usedCustom, true)

    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.inflateSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'deflate')
    t.assert.ok(!response.headers['content-length'], 'no content length')
    t.assert.equal(payload.toString('utf-8'), file)
  })

  test('using the custom `createGzip()` method', async (t) => {
    t.plan(4)

    let usedCustom = false
    const customZlib = { createGzip: () => (usedCustom = true) && zlib.createGzip() }

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, zlib: customZlib })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    t.assert.equal(usedCustom, true)

    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'gzip')
    t.assert.equal(payload.toString('utf-8'), file)
  })

  test('using the custom `createZstdCompress()` method', async (t) => {
    if (typeof zlib.createZstdCompress !== 'function') {
      t.skip('zstd not supported in this Node.js version')
      return
    }
    t.plan(4)

    let usedCustom = false
    const customZlib = { createZstdCompress: () => (usedCustom = true) && zlib.createZstdCompress() }

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, zlib: customZlib })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'zstd'
      }
    })
    t.assert.equal(usedCustom, true)

    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.zstdDecompressSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'zstd')
    t.assert.equal(payload.toString('utf-8'), file)
  })
})

describe('When a malformed custom `zlib` option is provided, it should compress data :', async () => {
  test('using the fallback default Node.js core `zlib.createBrotliCompress()` method', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      threshold: 0,
      zlib: true // will trigger a fallback on the default zlib.createBrotliCompress
    })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress('hello')
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'br'
      }
    })
    const payload = zlib.brotliDecompressSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), 'hello')
  })

  test('using the fallback default Node.js core `zlib.createDeflate()` method', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      threshold: 0,
      zlib: true // will trigger a fallback on the default zlib.createDeflate
    })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress('hello')
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    })
    const payload = zlib.inflateSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), 'hello')
  })

  test('using the fallback default Node.js core `zlib.createGzip()` method', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      threshold: 0,
      zlib: true // will trigger a fallback on the default zlib.createGzip
    })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress('hello')
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), 'hello')
  })

  test('using the fallback default Node.js core `zlib.createZstdCompress()` method', async (t) => {
    if (typeof zlib.createZstdCompress !== 'function') {
      t.skip('zstd not supported in this Node.js version')
      return
    }
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      threshold: 0,
      zlib: true // will trigger a fallback on the default zlib.createZstdCompress
    })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress('hello')
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'zstd'
      }
    })
    const payload = zlib.zstdDecompressSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), 'hello')
  })
})

describe('When `inflateIfDeflated` is `true` and `X-No-Compression` request header is `true` :', async () => {
  test('it should uncompress payloads using the deflate algorithm', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0, inflateIfDeflated: true })

    const json = { hello: 'world' }
    fastify.get('/', (_request, reply) => {
      reply.send(zlib.deflateSync(JSON.stringify(json)))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'x-no-compression': true
      }
    })
    t.assert.equal(response.statusCode, 200)
    t.assert.ok(!response.headers.vary)
    t.assert.ok(!response.headers['content-encoding'])
    t.assert.deepEqual(JSON.parse('' + response.payload), json)
  })

  test('it should uncompress payloads using the gzip algorithm', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0, inflateIfDeflated: true })

    const json = { hello: 'world' }
    fastify.get('/', (_request, reply) => {
      reply.send(zlib.gzipSync(JSON.stringify(json)))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'x-no-compression': true
      }
    })
    t.assert.equal(response.statusCode, 200)
    t.assert.ok(!response.headers.vary)
    t.assert.ok(!response.headers['content-encoding'])
    t.assert.deepEqual(JSON.parse('' + response.payload), json)
  })
})

test('it should not uncompress payloads using the zip algorithm', async (t) => {
  t.plan(5)

  const fastify = Fastify()
  await fastify.register(compressPlugin, { threshold: 0, inflateIfDeflated: true })

  const json = { hello: 'world' }
  const zip = new AdmZip()
  zip.addFile('file.zip', Buffer.from(JSON.stringify(json), 'utf-8'))
  const fileBuffer = zip.toBuffer()

  fastify.get('/', (_request, reply) => {
    reply.compress(fileBuffer)
  })

  const response = await fastify.inject({
    url: '/',
    method: 'GET',
    headers: {
      'x-no-compression': true
    }
  })
  t.assert.equal(response.statusCode, 200)
  t.assert.ok(!response.headers.vary)
  t.assert.ok(!response.headers['content-encoding'])
  t.assert.deepEqual(response.rawPayload, fileBuffer)
  t.assert.equal(response.payload, fileBuffer.toString('utf-8'))
})

describe('It should not compress :', async () => {
  describe('Using `reply.compress()` :', async () => {
    test('when payload length is smaller than the `threshold` defined value', async (t) => {
      t.plan(4)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { threshold: 128 })

      fastify.get('/', (_request, reply) => {
        reply
          .type('text/plain')
          .compress('a message')
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'deflate'
        }
      })
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.equal(response.payload, 'a message')
    })

    test('when `customTypes` is set and does not match `Content-Type` reply header or `mime-db`', async (t) => {
      t.plan(3)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { customTypes: /x-user-header$/u })

      fastify.get('/', (_request, reply) => {
        reply
          .type('application/x-other-type')
          .compress(createReadStream('./package.json'))
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'gzip'
        }
      })
      t.assert.ok(!response.headers.vary, 'accept-encoding')
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.equal(response.statusCode, 200)
    })

    test('when `customTypes` is a function and returns false on the provided `Content-Type` reply header`', async (t) => {
      t.plan(3)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { customTypes: value => value === 'application/x-user-header' })

      fastify.get('/', (_request, reply) => {
        reply
          .type('application/x-other-type')
          .compress(createReadStream('./package.json'))
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'gzip'
        }
      })
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.equal(response.statusCode, 200)
    })

    test('when `X-No-Compression` request header is `true`', async (t) => {
      t.plan(4)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { global: true, threshold: 0 })

      const json = { hello: 'world' }
      fastify.get('/', (_request, reply) => {
        reply.compress(json)
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'x-no-compression': true
        }
      })
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.deepEqual(JSON.parse(response.payload), json)
    })

    test('when `Content-Type` reply header is not set and the content is not detected as a compressible type', async (t) => {
      t.plan(3)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { threshold: 0 })

      fastify.addHook('onSend', async (_request, response) => {
        response.header('Content-Type', undefined)
      })

      const json = { hello: 'world' }
      fastify.get('/', (_request, reply) => {
        // The auto-dectection will fallback as an 'application/json' type
        reply.compress(json)
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          accept: 'application/json',
          'accept-encoding': 'identity'
        }
      })
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.equal(response.payload, JSON.stringify(json))
    })

    test('when `Content-Type` reply header is a mime type with undefined compressible values', async (t) => {
      t.plan(4)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { threshold: 0 })

      fastify.get('/', (_request, reply) => {
        reply
          .type('image/webp')
          .compress('hello')
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'gzip, deflate, br'
        }
      })
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.equal(response.payload, 'hello')
    })

    test('when `Content-Type` reply header value is `text/event-stream`', async (t) => {
      t.plan(4)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { threshold: 0 })

      fastify.get('/', (_req, reply) => {
        const stream = new PassThrough()

        reply
          .type('text/event-stream')
          .compress(stream)

        stream.write('event: open\n\n')
        stream.write('event: change\ndata: schema\n\n')
        stream.end()
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET'
      })
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.deepEqual(response.payload, 'event: open\n\nevent: change\ndata: schema\n\n')
    })

    test('when `Content-Type` reply header value is an invalid type', async (t) => {
      t.plan(4)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { threshold: 0 })

      fastify.get('/', (_request, reply) => {
        reply
          .type('something/invalid')
          .compress('a message')
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'deflate'
        }
      })
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.equal(response.payload, 'a message')
    })

    test('when `Accept-Encoding` request header is missing', async (t) => {
      t.plan(3)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { global: true })

      fastify.get('/', (_request, reply) => {
        reply
          .type('text/plain')
          .compress(createReadStream('./package.json'))
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET'
      })
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
    })

    test('when `Accept-Encoding` request header is set to `identity`', async (t) => {
      t.plan(3)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { global: true, threshold: 0 })

      fastify.get('/', (_request, reply) => {
        reply.compress({ hello: 'world' })
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'identity'
        }
      })
      const payload = JSON.parse(response.payload)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.deepEqual({ hello: 'world' }, payload)
    })

    test('when `Accept-Encoding` request header value is not supported', async (t) => {
      t.plan(3)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { global: true })

      fastify.get('/', (_request, reply) => {
        reply
          .type('text/plain')
          .compress(createReadStream('./package.json'))
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'invalid'
        }
      })
      const file = readFileSync('./package.json', 'utf8')
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.equal(response.payload, file)
    })

    test('when `Accept-Encoding` request header value is not supported (with quality value)', async (t) => {
      t.plan(3)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { global: true })

      fastify.get('/', (_request, reply) => {
        reply
          .type('text/plain')
          .compress(createReadStream('./package.json'))
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'lzma;q=1.0'
        }
      })
      const file = readFileSync('./package.json', 'utf8')
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.equal(response.payload, file)
    })

    test('when `Accept-Encoding` request header is set to `identity and `inflateIfDeflated` is `true``', async (t) => {
      t.plan(3)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { global: true, inflateIfDeflated: true, threshold: 0 })

      fastify.get('/', (_request, reply) => {
        reply.compress({ hello: 'world' })
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'identity'
        }
      })
      const payload = JSON.parse(response.payload)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.deepEqual({ hello: 'world' }, payload)
    })
  })

  describe('Using `onSend` hook :', async () => {
    test('when there is no payload', async (t) => {
      t.plan(4)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { threshold: 0 })

      fastify.get('/', (_request, reply) => {
        reply.send(undefined)
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'gzip'
        }
      })
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.equal(response.payload, '')
    })

    test('when payload length is smaller than the `threshold` defined value', async (t) => {
      t.plan(4)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { threshold: 128 })

      fastify.get('/', (_request, reply) => {
        reply
          .header('Content-Type', 'text/plain')
          .send('a message')
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'deflate'
        }
      })
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.equal(response.payload, 'a message')
    })

    test('when `customTypes` is set and does not match `Content-Type` reply header or `mime-db`', async (t) => {
      t.plan(3)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { customTypes: /x-user-header$/u })

      fastify.get('/', (_request, reply) => {
        reply
          .type('application/x-other-type')
          .send(createReadStream('./package.json'))
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'gzip'
        }
      })
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.equal(response.statusCode, 200)
    })

    test('when `X-No-Compression` request header is `true`', async (t) => {
      t.plan(4)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { threshold: 0 })

      const json = { hello: 'world' }
      fastify.get('/', (_request, reply) => {
        reply.send(json)
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'x-no-compression': true
        }
      })
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.deepEqual(JSON.parse(response.payload), json)
    })

    test('when `Content-Type` reply header is not set and the content is not detected as a compressible type', async (t) => {
      t.plan(3)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { threshold: 0 })

      fastify.addHook('onSend', async (_request, response) => {
        response.header('Content-Type', undefined)
      })

      const json = { hello: 'world' }
      fastify.get('/', (_request, reply) => {
        // The auto-dectection will fallback as an 'application/json' type
        reply.send(json)
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          accept: 'application/json',
          'accept-encoding': 'identity'
        }
      })
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.equal(response.payload, JSON.stringify(json))
    })

    test('when `Content-Type` reply header is a mime type with undefined compressible values', async (t) => {
      t.plan(4)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { threshold: 0 })

      fastify.get('/', (_request, reply) => {
        reply
          .type('image/webp')
          .send('hello')
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'gzip, deflate, br'
        }
      })
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.equal(response.payload, 'hello')
    })

    test('when `Content-Type` reply header value is `text/event-stream`', async (t) => {
      t.plan(4)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { threshold: 0 })

      fastify.get('/', (_req, reply) => {
        const stream = new PassThrough()

        reply
          .header('Content-Type', 'text/event-stream')
          .send(stream)

        stream.write('event: open\n\n')
        stream.write('event: change\ndata: schema\n\n')
        stream.end()
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET'
      })
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.deepEqual(response.payload, 'event: open\n\nevent: change\ndata: schema\n\n')
    })

    test('when `Content-Type` reply header value is an invalid type', async (t) => {
      t.plan(4)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { threshold: 0 })

      fastify.get('/', (_request, reply) => {
        reply
          .header('Content-Type', 'something/invalid')
          .send('a message')
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'deflate'
        }
      })
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.equal(response.payload, 'a message')
    })

    test('when `Accept-Encoding` request header is missing', async (t) => {
      t.plan(3)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { global: true })

      fastify.get('/', (_request, reply) => {
        reply
          .header('Content-Type', 'text/plain')
          .send(createReadStream('./package.json'))
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET'
      })
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
    })

    test('when `Accept-Encoding` request header is set to `identity`', async (t) => {
      t.plan(3)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { global: true, threshold: 0 })

      fastify.get('/', (_request, reply) => {
        reply.send({ hello: 'world' })
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'identity'
        }
      })
      const payload = JSON.parse(response.payload)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.deepEqual({ hello: 'world' }, payload)
    })

    test('when `Accept-Encoding` request header value is not supported', async (t) => {
      t.plan(2)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { global: true })

      fastify.get('/', (_request, reply) => {
        reply
          .header('Content-Type', 'text/plain')
          .send('something')
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'invalid'
        }
      })
      t.assert.equal(response.statusCode, 200)
      t.assert.equal(response.payload, 'something')
    })

    test('when `Accept-Encoding` request header value is not supported (with quality value)', async (t) => {
      t.plan(3)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { global: true })

      fastify.get('/', (_request, reply) => {
        reply
          .header('Content-Type', 'text/plain')
          .send(createReadStream('./package.json'))
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'lzma;q=1.0'
        }
      })
      const file = readFileSync('./package.json', 'utf8')
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.equal(response.payload, file)
    })

    test('when `Accept-Encoding` request header is set to `identity and `inflateIfDeflated` is `true``', async (t) => {
      t.plan(3)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { global: true, inflateIfDeflated: true, threshold: 0 })

      fastify.get('/', (_request, reply) => {
        reply.send({ hello: 'world' })
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'identity'
        }
      })
      const payload = JSON.parse(response.payload)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.deepEqual({ hello: 'world' }, payload)
    })
  })
})

describe('It should not double-compress :', async () => {
  test('when using `reply.compress()` to send an already deflated Stream', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(
          createReadStream('./package.json').pipe(zlib.createDeflate())
        )
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.inflateSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'deflate')
    t.assert.equal(payload.toString('utf-8'), file)
  })

  test('when using `reply.compress()` to send an already gzipped Stream', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(
          createReadStream('./package.json').pipe(zlib.createGzip())
        )
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'gzip')
    t.assert.equal(payload.toString('utf-8'), file)
  })

  test('when using `onSend` hook to send an already brotli compressed Stream', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, threshold: 0 })

    const file = readFileSync('./package.json', 'utf8')
    fastify.get('/', (_request, reply) => {
      const payload = zlib.brotliCompressSync(file)

      reply
        .type('application/json')
        .header('content-encoding', 'br')
        .header('content-length', payload.length)
        .send(payload)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'br'
      }
    })
    const payload = zlib.brotliDecompressSync(response.rawPayload)
    t.assert.ok(!response.headers.vary)
    t.assert.equal(response.headers['content-encoding'], 'br')
    t.assert.equal(response.headers['content-length'], response.rawPayload.length.toString())
    t.assert.equal(payload.toString('utf-8'), file)
  })

  test('when using `onSend` hook to send an already deflated Stream', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, threshold: 0 })

    const file = readFileSync('./package.json', 'utf8')
    fastify.get('/', (_request, reply) => {
      const payload = zlib.deflateSync(file)

      reply
        .type('application/json')
        .header('content-encoding', 'deflate')
        .header('content-length', payload.length)
        .send(payload)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    })
    const payload = zlib.inflateSync(response.rawPayload)
    t.assert.ok(!response.headers.vary)
    t.assert.equal(response.headers['content-encoding'], 'deflate')
    t.assert.equal(response.headers['content-length'], response.rawPayload.length.toString())
    t.assert.equal(payload.toString('utf-8'), file)
  })

  test('when using `onSend` hook to send an already gzipped Stream', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, threshold: 0 })

    const file = readFileSync('./package.json', 'utf8')
    fastify.get('/', (_request, reply) => {
      const payload = zlib.gzipSync(file)

      reply
        .type('application/json')
        .header('content-encoding', 'gzip')
        .header('content-length', payload.length)
        .send(payload)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.ok(!response.headers.vary)
    t.assert.equal(response.headers['content-encoding'], 'gzip')
    t.assert.equal(response.headers['content-length'], response.rawPayload.length.toString())
    t.assert.equal(payload.toString('utf-8'), file)
  })
})

describe('It should not compress Stream data and add a `Content-Encoding` reply header :', async () => {
  describe('Using `onSend` hook if `Accept-Encoding` request header value is `identity`', async () => {
    test('when `inflateIfDeflated` is `true` and `encodings` is not set', async (t) => {
      t.plan(4)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { global: true, inflateIfDeflated: true })

      fastify.get('/', (_request, reply) => {
        reply
          .header('Content-Type', 'application/octet-stream')
          .send(createReadStream('./package.json'))
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'identity'
        }
      })
      const file = readFileSync('./package.json', 'utf8')
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.equal(response.headers['content-encoding'], 'identity')
      t.assert.equal(file, response.payload)
    })

    test('when `inflateIfDeflated` is `true` and `encodings` is set', async (t) => {
      t.plan(4)

      const fastify = Fastify()
      await fastify.register(compressPlugin, {
        global: true,
        inflateIfDeflated: true,
        encodings: ['deflate', 'gzip']
      })

      fastify.get('/', (_request, reply) => {
        reply.send(createReadStream('./package.json'))
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          accept: 'application/json',
          'accept-encoding': 'identity'
        }
      })
      const file = readFileSync('./package.json', 'utf-8')
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.equal(response.headers['content-encoding'], 'identity')
      t.assert.deepEqual(response.payload, file)
    })
  })

  describe('Using `reply.compress()` if `Accept-Encoding` request header value is `identity`', async () => {
    test('when `inflateIfDeflated` is `true` and `encodings` is not set', async (t) => {
      t.plan(4)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { global: true, inflateIfDeflated: true })

      fastify.get('/', (_request, reply) => {
        reply
          .type('application/octet-stream')
          .compress(createReadStream('./package.json'))
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': 'identity'
        }
      })
      const file = readFileSync('./package.json', 'utf8')
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.equal(response.headers['content-encoding'], 'identity')
      t.assert.equal(file, response.payload)
    })

    test('when `inflateIfDeflated` is `true` and `encodings` is set', async (t) => {
      t.plan(4)

      const fastify = Fastify()
      await fastify.register(compressPlugin, {
        global: true,
        inflateIfDeflated: true,
        encodings: ['deflate', 'gzip']
      })

      fastify.get('/', (_request, reply) => {
        reply.compress(createReadStream('./package.json'))
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          accept: 'application/json',
          'accept-encoding': 'identity'
        }
      })
      const file = readFileSync('./package.json', 'utf-8')
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers.vary)
      t.assert.equal(response.headers['content-encoding'], 'identity')
      t.assert.deepEqual(response.payload, file)
    })
  })
})

test('It should return a serialized payload when `inflateIfDeflated` is `true` and `X-No-Compression` request header is `true`', async (t) => {
  t.plan(8)

  const fastify = Fastify()
  await fastify.register(compressPlugin, {
    global: true,
    inflateIfDeflated: true,
    threshold: 0
  })

  const json = { hello: 'world' }
  const compressedBufferPayload = zlib.brotliCompressSync(Buffer.from(json.toString()))

  fastify.get('/one', (_request, reply) => {
    reply.send(json)
  })

  fastify.get('/two', (_request, reply) => {
    reply.send(compressedBufferPayload)
  })

  const one = await fastify.inject({
    url: '/one',
    method: 'GET',
    headers: {
      'x-no-compression': true
    }
  })
  t.assert.equal(one.statusCode, 200)
  t.assert.ok(!one.headers.vary)
  t.assert.ok(!one.headers['content-encoding'])
  t.assert.deepEqual(JSON.parse(one.payload), json)

  const two = await fastify.inject({
    url: '/two',
    method: 'GET',
    headers: {
      'x-no-compression': true
    }
  })
  t.assert.equal(two.statusCode, 200)
  t.assert.ok(!two.headers.vary)
  t.assert.ok(!two.headers['content-encoding'])
  t.assert.equal(two.payload, compressedBufferPayload.toString())
})

test('It should close the stream', async (t) => {
  t.plan(3)

  const fastify = Fastify()
  await fastify.register(compressPlugin, { global: true })

  const stream = createReadStream('./package.json')
  const closed = once(stream, 'close')

  fastify.get('/', (_request, reply) => {
    stream.on('close', () => t.assert.ok('stream closed'))

    reply
      .type('text/plain')
      .compress(stream)
  })

  const response = await fastify.inject({
    url: '/',
    method: 'GET'
  })

  const file = readFileSync('./package.json', 'utf8')
  t.assert.equal(response.statusCode, 200)
  t.assert.equal(file, response.payload)
  await closed
})

test('It should log an existing error with stream onEnd handler', async (t) => {
  t.plan(1)

  let actual = null
  const logger = new Writable({
    write (chunk, _encoding, callback) {
      actual = JSON.parse(chunk.toString())
      callback()
    }
  })

  const fastify = Fastify({
    global: true,
    logger: {
      level: 'error',
      stream: logger
    }
  })
  await fastify.register(compressPlugin)

  const expect = new Error('something wrong')

  fastify.get('/', (_request, reply) => {
    const stream = new Readable({
      read () {
        this.destroy(expect)
      }
    })

    reply
      .type('text/plain')
      .compress(stream)
  })

  await fastify.inject({
    url: '/',
    method: 'GET',
    headers: {
      'accept-encoding': 'gzip'
    }
  })
  t.assert.equal(actual.msg, expect.message)
})

describe('It should support stream1 :', async () => {
  test('when using `reply.compress()`', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, threshold: 0 })

    fastify.get('/', (_request, reply) => {
      const stream = JSONStream.stringify()

      reply
        .type('text/plain')
        .compress(stream)

      stream.write({ hello: 'world' })
      stream.end({ a: 42 })
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'gzip')
    t.assert.deepEqual(JSON.parse(payload.toString()), [{ hello: 'world' }, { a: 42 }])
  })

  test('when using `onSend` hook', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, threshold: 0 })

    fastify.get('/', (_request, reply) => {
      const stream = JSONStream.stringify()

      reply
        .type('text/plain')
        .send(stream)

      stream.write({ hello: 'world' })
      stream.end({ a: 42 })
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'gzip')
    t.assert.deepEqual(JSON.parse(payload.toString()), [{ hello: 'world' }, { a: 42 }])
  })
})

describe('It should remove `Content-Length` header :', async () => {
  // `./package.json` is small enough to be compressed synchronously, and the synchronous
  // path knows the compressed size, so it replaces the stale `Content-Length` with an
  // accurate one instead of removing it. `syncThreshold: 0` restores the streamed behaviour.
  test('using `reply.compress()`', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, syncThreshold: 0 })

    fastify.get('/', (_request, reply) => {
      readFile('./package.json', 'utf8', (err, data) => {
        if (err) {
          return reply.send(err)
        }

        reply
          .type('text/plain')
          .header('content-length', '' + data.length)
          .compress(data)
      })
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.inflateSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'deflate')
    t.assert.ok(!response.headers['content-length'], 'no content length')
    t.assert.equal(payload.toString('utf-8'), file)
  })

  test('using `reply.compress()` on a Stream when `inflateIfDeflated` is `true` and `X-No-Compression` request header is `true`', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, inflateIfDeflated: true })

    fastify.get('/', (_request, reply) => {
      reply
        .type('application/octet-stream')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'x-no-compression': true
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    t.assert.equal(response.statusCode, 200)
    t.assert.ok(!response.headers.vary)
    t.assert.ok(!response.headers['content-length'], 'no content length')
    t.assert.equal(file, response.payload)
  })

  test('using `onSend` hook', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, syncThreshold: 0 })

    fastify.get('/', (_request, reply) => {
      readFile('./package.json', 'utf8', (err, data) => {
        if (err) {
          return reply.send(err)
        }

        reply
          .type('text/plain')
          .header('content-length', '' + data.length)
          .send(data)
      })
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.inflateSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'deflate')
    t.assert.ok(!response.headers['content-length'], 'no content length')
    t.assert.equal(payload.toString('utf-8'), file)
  })

  test('using `onSend` hook on a Stream When `inflateIfDeflated` is `true` and `X-No-Compression` request header is `true`', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, inflateIfDeflated: true })

    fastify.get('/', (_request, reply) => {
      reply
        .header('Content-Type', 'application/octet-stream')
        .send(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'x-no-compression': true
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    t.assert.equal(response.statusCode, 200)
    t.assert.ok(!response.headers.vary)
    t.assert.ok(!response.headers['content-length'], 'no content length')
    t.assert.equal(file, response.payload)
  })
})

describe('When `removeContentLengthHeader` is `false`, it should not remove `Content-Length` header :', async () => {
  test('using `reply.compress()`', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, removeContentLengthHeader: false })

    fastify.get('/', (_request, reply) => {
      readFile('./package.json', 'utf8', (err, data) => {
        if (err) {
          return reply.send(err)
        }

        reply
          .type('text/plain')
          .header('content-length', '' + data.length)
          .compress(data)
      })
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.inflateSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'deflate')
    t.assert.equal(response.headers['content-length'], payload.length.toString())
    t.assert.equal(payload.toString('utf-8'), file)
  })

  test('using `onSend` hook', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, removeContentLengthHeader: false })

    fastify.get('/', (_request, reply) => {
      readFile('./package.json', 'utf8', (err, data) => {
        if (err) {
          return reply.send(err)
        }

        reply
          .type('text/plain')
          .header('content-length', '' + data.length)
          .send(data)
      })
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.inflateSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'deflate')
    t.assert.equal(response.headers['content-length'], payload.length.toString())
    t.assert.equal(payload.toString('utf-8'), file)
  })
})

describe('It should add hooks correctly: ', async () => {
  test('`onRequest` hooks', async (t) => {
    t.plan(14)

    const fastify = Fastify()

    fastify.addHook('onRequest', async (_request, reply) => {
      reply.header('x-fastify-global-test', 'ok')
    })

    await fastify.register(compressPlugin, { global: true, threshold: 0 })

    fastify.get('/one', {
      onRequest: [
        async (_request, reply) => { reply.header('x-fastify-test-one', 'ok') }
      ]
    }, (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    fastify.get('/two', {
      onRequest: async (_request, reply) => { reply.header('x-fastify-test-two', 'ok') }
    }, (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    fastify.get('/three', { onRequest: null }, (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const file = readFileSync('./package.json', 'utf8')
    await fastify.inject({
      url: '/one',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    }).then((response) => {
      const payload = zlib.inflateSync(response.rawPayload)
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers['content-length'], 'no content length')
      t.assert.equal(response.headers['x-fastify-global-test'], 'ok')
      t.assert.equal(response.headers['x-fastify-test-one'], 'ok')
      t.assert.equal(payload.toString('utf-8'), file)
    }).catch((err) => {
      t.error(err)
    })

    await fastify.inject({
      url: '/two',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    }).then((response) => {
      const payload = zlib.inflateSync(response.rawPayload)
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers['content-length'], 'no content length')
      t.assert.equal(response.headers['x-fastify-global-test'], 'ok')
      t.assert.equal(response.headers['x-fastify-test-two'], 'ok')
      t.assert.equal(payload.toString('utf-8'), file)
    }).catch((err) => {
      t.error(err)
    })

    await fastify.inject({
      url: '/three',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    }).then((response) => {
      const payload = zlib.inflateSync(response.rawPayload)
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers['content-length'], 'no content length')
      t.assert.equal(response.headers['x-fastify-global-test'], 'ok')
      t.assert.equal(payload.toString('utf-8'), file)
    }).catch((err) => {
      t.error(err)
    })
  })

  test('`onSend` hooks', async (t) => {
    t.plan(14)

    const fastify = Fastify()

    fastify.addHook('onSend', async (_request, reply) => {
      reply.header('x-fastify-global-test', 'ok')
    })

    await fastify.register(compressPlugin, { global: true, threshold: 0 })

    fastify.get('/one', {
      onSend: [
        async (_request, reply) => { reply.header('x-fastify-test-one', 'ok') }
      ]
    }, (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    fastify.get('/two', {
      onSend: async (_request, reply) => { reply.header('x-fastify-test-two', 'ok') }
    }, (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    fastify.get('/three', { onSend: null }, (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const file = readFileSync('./package.json', 'utf8')
    await fastify.inject({
      url: '/one',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    }).then((response) => {
      const payload = zlib.inflateSync(response.rawPayload)
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers['content-length'], 'no content length')
      t.assert.equal(response.headers['x-fastify-global-test'], 'ok')
      t.assert.equal(response.headers['x-fastify-test-one'], 'ok')
      t.assert.equal(payload.toString('utf-8'), file)
    }).catch((err) => {
      t.error(err)
    })

    await fastify.inject({
      url: '/two',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    }).then((response) => {
      const payload = zlib.inflateSync(response.rawPayload)
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers['content-length'], 'no content length')
      t.assert.equal(response.headers['x-fastify-global-test'], 'ok')
      t.assert.equal(response.headers['x-fastify-test-two'], 'ok')
      t.assert.equal(payload.toString('utf-8'), file)
    }).catch((err) => {
      t.error(err)
    })

    await fastify.inject({
      url: '/three',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    }).then((response) => {
      const payload = zlib.inflateSync(response.rawPayload)
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers['content-length'], 'no content length')
      t.assert.equal(response.headers['x-fastify-global-test'], 'ok')
      t.assert.equal(payload.toString('utf-8'), file)
    }).catch((err) => {
      t.error(err)
    })
  })

  test('`preParsing` hooks', async (t) => {
    t.plan(14)

    const fastify = Fastify()

    fastify.addHook('preParsing', async (_request, reply, payload) => {
      reply.header('x-fastify-global-test', 'ok')
      return payload
    })

    await fastify.register(compressPlugin, { global: true, threshold: 0 })

    fastify.get('/one', {
      preParsing: [
        async (_request, reply, payload) => {
          reply.header('x-fastify-test-one', 'ok')
          return payload
        }
      ]
    }, (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    fastify.get('/two', {
      preParsing: async (_request, reply, payload) => {
        reply.header('x-fastify-test-two', 'ok')
        return payload
      }
    }, (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    fastify.get('/three', { preParsing: null }, (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const file = readFileSync('./package.json', 'utf8')
    await fastify.inject({
      url: '/one',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    }).then((response) => {
      const payload = zlib.inflateSync(response.rawPayload)
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers['content-length'], 'no content length')
      t.assert.equal(response.headers['x-fastify-global-test'], 'ok')
      t.assert.equal(response.headers['x-fastify-test-one'], 'ok')
      t.assert.equal(payload.toString('utf-8'), file)
    }).catch((err) => {
      t.error(err)
    })

    await fastify.inject({
      url: '/two',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    }).then((response) => {
      const payload = zlib.inflateSync(response.rawPayload)
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers['content-length'], 'no content length')
      t.assert.equal(response.headers['x-fastify-global-test'], 'ok')
      t.assert.equal(response.headers['x-fastify-test-two'], 'ok')
      t.assert.equal(payload.toString('utf-8'), file)
    }).catch((err) => {
      t.error(err)
    })

    await fastify.inject({
      url: '/three',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    }).then((response) => {
      const payload = zlib.inflateSync(response.rawPayload)
      t.assert.equal(response.statusCode, 200)
      t.assert.ok(!response.headers['content-length'], 'no content length')
      t.assert.equal(response.headers['x-fastify-global-test'], 'ok')
      t.assert.equal(payload.toString('utf-8'), file)
    }).catch((err) => {
      t.error(err)
    })
  })
})

describe('When `Accept-Encoding` request header values are not supported and `onUnsupportedEncoding` is defined :', async () => {
  test('it should call the defined `onUnsupportedEncoding()` method', async (t) => {
    t.plan(2)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      onUnsupportedEncoding: (encoding, _request, reply) => {
        reply.code(406)
        return JSON.stringify({ hello: encoding })
      }
    })

    fastify.get('/', (_request, reply) => {
      reply
        .header('Content-Type', 'text/plain')
        .send(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'hello'
      }
    })
    t.assert.equal(response.statusCode, 406)
    t.assert.deepEqual(JSON.parse(response.payload), { hello: 'hello' })
  })

  test('it should call the defined `onUnsupportedEncoding()` method and throw an error', async (t) => {
    t.plan(2)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      onUnsupportedEncoding: (_encoding, _request, reply) => {
        reply.code(406)
        throw new Error('testing error')
      }
    })

    fastify.get('/', (_request, reply) => {
      reply
        .header('Content-Type', 'text/plain')
        .send(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'hello'
      }
    })
    t.assert.equal(response.statusCode, 406)
    t.assert.deepEqual(JSON.parse(response.payload), {
      error: 'Not Acceptable',
      message: 'testing error',
      statusCode: 406
    })
  })
})

describe('`Accept-Encoding` request header values :', async () => {
  test('can contain white space', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    const json = { hello: 'world' }

    fastify.get('/', (_request, reply) => {
      reply.send(json)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'hello, gzip'
      }
    })
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'gzip')
    t.assert.equal(payload.toString('utf-8'), JSON.stringify(json))
  })

  test('can contain mixed uppercase and lowercase characters (e.g.: compressing a Stream)', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'GZiP'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'gzip')
    t.assert.equal(payload.toString('utf-8'), file)
  })

  test('can contain mixed uppercase and lowercase characters (e.g.: compressing a Buffer)', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, threshold: 0 })

    const buf = Buffer.from('hello world')
    fastify.get('/', (_request, reply) => {
      reply.compress(buf)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'GzIp'
      }
    })
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), buf.toString())
  })

  test('should support `gzip` alias value `x-gzip`', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(
          createReadStream('./package.json')
        )
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'x-gzip'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'gzip')
    t.assert.equal(payload.toString('utf-8'), file)
  })

  for (const header of ['gzip;q=0, *', 'x-gzip;q=0, *', 'gzip ; q=0, *', 'deflate,\tgzip;q=0, *', 'gzip, *', '*, gzip']) {
    test(`should resolve \`*\` to the encodings that are not listed when \`gzip\` is listed (\`${header}\`)`, async (t) => {
      t.plan(3)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { threshold: 0 })

      const json = { hello: 'world' }
      fastify.get('/', (_request, reply) => {
        reply.send(json)
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': header
        }
      })
      // `*` matches the first supported encoding that is not listed
      const hasZstd = typeof zlib.createZstdCompress === 'function'
      const payload = hasZstd
        ? zlib.zstdDecompressSync(response.rawPayload)
        : zlib.brotliDecompressSync(response.rawPayload)
      t.assert.equal(response.headers.vary, 'accept-encoding')
      t.assert.equal(response.headers['content-encoding'], hasZstd ? 'zstd' : 'br')
      t.assert.equal(payload.toString('utf-8'), JSON.stringify(json))
    })
  }

  test('should not use an encoding listed as not acceptable for `*`', async (t) => {
    t.plan(2)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    const json = { hello: 'world' }
    fastify.get('/', (_request, reply) => {
      reply.send(json)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'br;q=0, gzip;q=0, deflate;q=0, *'
      }
    })
    if (typeof zlib.createZstdCompress === 'function') {
      t.assert.equal(response.headers['content-encoding'], 'zstd')
      t.assert.equal(zlib.zstdDecompressSync(response.rawPayload).toString('utf-8'), JSON.stringify(json))
    } else {
      t.assert.equal(response.headers['content-encoding'], undefined)
      t.assert.equal(response.payload, JSON.stringify(json))
    }
  })

  test('should use the next supported encoding for `*` when `gzip` is not acceptable', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, encodings: ['gzip', 'deflate'] })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip;q=0, *'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.inflateSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'deflate')
    t.assert.equal(payload.toString('utf-8'), file)
  })

  for (const header of ['br;q=0, *', 'pack200-gzip, *', 'gzip2, *', 'xgzip, *']) {
    test(`should still use \`gzip\` for \`*\` when \`gzip\` is not listed (\`${header}\`)`, async (t) => {
      t.plan(3)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { threshold: 0 })

      const json = { hello: 'world' }
      fastify.get('/', (_request, reply) => {
        reply.send(json)
      })

      const response = await fastify.inject({
        url: '/',
        method: 'GET',
        headers: {
          'accept-encoding': header
        }
      })
      const payload = zlib.gunzipSync(response.rawPayload)
      t.assert.equal(response.headers.vary, 'accept-encoding')
      t.assert.equal(response.headers['content-encoding'], 'gzip')
      t.assert.equal(payload.toString('utf-8'), JSON.stringify(json))
    })
  }

  test('should use the enabled encodings for `*` when `gzip` is not enabled', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0, encodings: ['br'] })

    const json = { hello: 'world' }
    fastify.get('/', (_request, reply) => {
      reply.send(json)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': '*'
      }
    })
    const payload = zlib.brotliDecompressSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'br')
    t.assert.equal(payload.toString('utf-8'), JSON.stringify(json))
  })

  test('should use the enabled encodings for `*` with `reply.compress()` when `gzip` is not enabled', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: false, encodings: ['br'] })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': '*'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.brotliDecompressSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'br')
    t.assert.equal(payload.toString('utf-8'), file)
  })

  test('should support quality syntax', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(
          createReadStream('./package.json').pipe(zlib.createDeflate())
        )
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip;q=0.5,deflate;q=0.6,identity;q=0.3'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.inflateSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'deflate')
    t.assert.equal(payload.toString('utf-8'), file)
  })
})

test('It should compress data if `customTypes` is set and matches `Content-Type` reply header value', async (t) => {
  t.plan(3)
  const fastify = Fastify()
  await fastify.register(compressPlugin, { customTypes: /x-user-header$/u })

  fastify.get('/', (_request, reply) => {
    reply
      .type('application/x-user-header')
      .send(createReadStream('./package.json'))
  })

  const response = await fastify.inject({
    url: '/',
    method: 'GET',
    headers: {
      'accept-encoding': 'gzip'
    }
  })
  const file = readFileSync('./package.json', 'utf8')
  const payload = zlib.gunzipSync(response.rawPayload)
  t.assert.equal(response.headers.vary, 'accept-encoding')
  t.assert.equal(response.headers['content-encoding'], 'gzip')
  t.assert.equal(payload.toString('utf-8'), file)
})

test('It should compress data if `customTypes` is a function and returns true on the provided `Content-Type` reply header value', async (t) => {
  t.plan(3)
  const fastify = Fastify()
  await fastify.register(compressPlugin, { customTypes: value => value === 'application/x-user-header' })

  fastify.get('/', (_request, reply) => {
    reply
      .type('application/x-user-header')
      .send(createReadStream('./package.json'))
  })

  const response = await fastify.inject({
    url: '/',
    method: 'GET',
    headers: {
      'accept-encoding': 'gzip'
    }
  })
  const file = readFileSync('./package.json', 'utf8')
  const payload = zlib.gunzipSync(response.rawPayload)
  t.assert.equal(response.headers.vary, 'accept-encoding')
  t.assert.equal(response.headers['content-encoding'], 'gzip')
  t.assert.equal(payload.toString('utf-8'), file)
})

test('It should not apply `customTypes` option if the passed value is not a RegExp or Function', async (t) => {
  t.plan(3)

  const fastify = Fastify()
  await fastify.register(compressPlugin, { customTypes: 'x-user-header' })

  fastify.get('/', (_request, reply) => {
    reply
      .type('application/x-user-header')
      .send(createReadStream('./package.json'))
  })

  const response = await fastify.inject({
    url: '/',
    method: 'GET',
    headers: {
      'accept-encoding': 'gzip'
    }
  })
  t.assert.ok(!response.headers.vary)
  t.assert.ok(!response.headers['content-encoding'])
  t.assert.equal(response.statusCode, 200)
})

test('When `encodings` option is set, it should only use the registered value', async (t) => {
  t.plan(3)

  const fastify = Fastify()
  await fastify.register(compressPlugin, { encodings: ['deflate'] })

  fastify.get('/', (_request, reply) => {
    reply.send(createReadStream('./package.json'))
  })

  const response = await fastify.inject({
    url: '/',
    method: 'GET',
    headers: {
      'accept-encoding': 'br,gzip,deflate'
    }
  })
  t.assert.equal(response.headers.vary, 'accept-encoding')
  t.assert.equal(response.headers['content-encoding'], 'deflate')
  t.assert.equal(response.statusCode, 200)
})

describe('It should send data compressed according to `brotliOptions` :', async () => {
  test('when using br encoding', async (t) => {
    t.plan(4)
    const brotliOptions = {
      params: {
        [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
        [zlib.constants.BROTLI_PARAM_QUALITY]: 8
      }
    }

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, brotliOptions })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'br'
      }
    })

    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.brotliDecompressSync(response.rawPayload, brotliOptions)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'br')
    t.assert.equal(payload.toString('utf-8'), file)

    const compressedPayload = zlib.brotliCompressSync(file, brotliOptions)
    t.assert.deepEqual(response.rawPayload, compressedPayload)
  })

  test('default BROTLI_PARAM_QUALITY to be 4', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true })

    const file = readFileSync('./package.json', 'utf8')
    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(file)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'br'
      }
    })

    const defaultBrotliOptions = {
      params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 }
    }
    const compressedPayload = zlib.brotliCompressSync(file, defaultBrotliOptions)
    t.assert.deepEqual(response.rawPayload, compressedPayload)
  })

  test('default BROTLI_PARAM_QUALITY to be 4 when `global` is `false`', async (t) => {
    t.plan(2)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: false })

    const file = readFileSync('./package.json', 'utf8')
    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(file)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'br'
      }
    })

    const defaultBrotliOptions = {
      params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 }
    }
    const compressedPayload = zlib.brotliCompressSync(file, defaultBrotliOptions)
    t.assert.deepEqual(response.rawPayload, compressedPayload)

    // zlib's own default of quality 11 is far more expensive and must not be used
    const maxQualityPayload = zlib.brotliCompressSync(file)
    t.assert.notDeepEqual(response.rawPayload, maxQualityPayload)
  })

  test('user supplied `brotliOptions` still take precedence when `global` is `false`', async (t) => {
    t.plan(1)

    const brotliOptions = {
      params: {
        [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
        [zlib.constants.BROTLI_PARAM_QUALITY]: 8
      }
    }

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: false, brotliOptions })

    const file = readFileSync('./package.json', 'utf8')
    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(file)
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'br'
      }
    })

    const compressedPayload = zlib.brotliCompressSync(file, brotliOptions)
    t.assert.deepEqual(response.rawPayload, compressedPayload)
  })
})

describe('It should send data compressed according to `zlibOptions` :', async () => {
  test('when using deflate encoding', async (t) => {
    t.plan(3)

    const zlibOptions = {
      level: 1,
      dictionary: Buffer.from('fastifycompress')
    }

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      zlibOptions
    })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    })
    const file = readFileSync('./package.json')
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'deflate')
    t.assert.deepEqual(response.rawPayload, zlib.deflateSync(file, zlibOptions))
  })

  test('when using gzip encoding', async (t) => {
    t.plan(3)

    const zlibOptions = { level: 1 }

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      zlibOptions
    })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    const file = readFileSync('./package.json')
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'gzip')
    t.assert.deepEqual(response.rawPayload, zlib.gzipSync(file, zlibOptions))
  })
})

test('It should concat `accept-encoding` to `Vary` reply header if present', async (t) => {
  t.plan(2)

  const fastify = Fastify()
  await fastify.register(compressPlugin, { global: true })

  fastify.get('/', (_request, reply) => {
    reply
      .header('vary', 'different-header')
      .type('text/plain')
      .compress(createReadStream('./package.json'))
  })

  fastify.get('/foo', (_request, reply) => {
    reply
      .header('vary', ['different-header', 'my-header'])
      .type('text/plain')
      .compress(createReadStream('./package.json'))
  })

  await fastify.inject({
    url: '/',
    method: 'GET',
    headers: {
      'accept-encoding': 'deflate'
    }
  }).then((response) => {
    t.assert.deepEqual(response.headers.vary, 'different-header, accept-encoding')
  }).catch((err) => {
    t.error(err)
  })

  await fastify.inject({
    url: '/foo',
    method: 'GET',
    headers: {
      'accept-encoding': 'deflate'
    }
  }).then((response) => {
    t.assert.deepEqual(response.headers.vary, 'different-header, my-header, accept-encoding')
  }).catch((err) => {
    t.error(err)
  })
})

test('It should not add `accept-encoding` to `Vary` reply header if already present', async (t) => {
  t.plan(2)

  const fastify = Fastify()
  await fastify.register(compressPlugin, { global: true })

  fastify.get('/', (_request, reply) => {
    reply
      .header('vary', 'accept-encoding,different-header')
      .type('text/plain')
      .compress(createReadStream('./package.json'))
  })

  fastify.get('/foo', (_request, reply) => {
    reply
      .header('vary', 'accept-encoding, different-header, my-header')
      .type('text/plain')
      .compress(createReadStream('./package.json'))
  })

  await fastify.inject({
    url: '/',
    method: 'GET',
    headers: {
      'accept-encoding': 'deflate'
    }
  }).then((response) => {
    t.assert.deepEqual(response.headers.vary, 'accept-encoding,different-header')
  }).catch((err) => {
    t.error(err)
  })

  await fastify.inject({
    url: '/foo',
    method: 'GET',
    headers: {
      'accept-encoding': 'deflate'
    }
  }).then((response) => {
    t.assert.deepEqual(response.headers.vary, 'accept-encoding, different-header, my-header')
  }).catch((err) => {
    t.error(err)
  })
})

test('It should handle case-insensitivity, substring safety, and wildcard in Vary header', async (t) => {
  t.plan(3)

  const fastify = Fastify()
  await fastify.register(compressPlugin, { global: true })

  fastify.get('/case', (_request, reply) => {
    reply
      .header('vary', 'Accept-Encoding')
      .type('text/plain')
      .compress(createReadStream('./package.json'))
  })

  fastify.get('/substring', (_request, reply) => {
    reply
      .header('vary', 'x-accept-encoding')
      .type('text/plain')
      .compress(createReadStream('./package.json'))
  })

  fastify.get('/wildcard', (_request, reply) => {
    reply
      .header('vary', '*')
      .type('text/plain')
      .compress(createReadStream('./package.json'))
  })

  const res1 = await fastify.inject({
    url: '/case',
    method: 'GET',
    headers: { 'accept-encoding': 'deflate' }
  })
  t.assert.equal(res1.headers.vary, 'Accept-Encoding')

  const res2 = await fastify.inject({
    url: '/substring',
    method: 'GET',
    headers: { 'accept-encoding': 'deflate' }
  })
  t.assert.equal(res2.headers.vary, 'x-accept-encoding, accept-encoding')

  const res3 = await fastify.inject({
    url: '/wildcard',
    method: 'GET',
    headers: { 'accept-encoding': 'deflate' }
  })
  t.assert.equal(res3.headers.vary, '*')
})

test('It should follow the `Accept-Encoding` request header encoding order', async (t) => {
  t.plan(3)

  const fastify = Fastify()
  await fastify.register(compressPlugin, { global: true })

  fastify.get('/', (_request, reply) => {
    reply
      .type('text/plain')
      .compress(createReadStream('./package.json'))
  })

  const response = await fastify.inject({
    url: '/',
    method: 'GET',
    headers: {
      'accept-encoding': 'invalid,br,gzip'
    }
  })
  const file = readFileSync('./package.json', 'utf8')
  const payload = zlib.brotliDecompressSync(response.rawPayload)
  t.assert.equal(response.headers.vary, 'accept-encoding')
  t.assert.equal(response.headers['content-encoding'], 'br')
  t.assert.equal(payload.toString('utf-8'), file)
})

test('It should sort and follow custom `encodings` options', async (t) => {
  t.plan(3)

  const fastify = Fastify()
  await fastify.register(compressPlugin, {
    global: true,
    encodings: ['br', 'gzip']
  })

  fastify.get('/', (_request, reply) => {
    reply
      .type('text/plain')
      .compress(createReadStream('./package.json'))
  })

  const response = await fastify.inject({
    url: '/',
    method: 'GET',
    headers: {
      'accept-encoding': 'hello,gzip,br'
    }
  })
  const file = readFileSync('./package.json', 'utf8')
  const payload = zlib.brotliDecompressSync(response.rawPayload)
  t.assert.equal(response.headers.vary, 'accept-encoding')
  t.assert.equal(response.headers['content-encoding'], 'br')
  t.assert.equal(payload.toString('utf-8'), file)
})

test('It should sort and prefer the order of custom `encodings` options', async (t) => {
  t.plan(3)

  const fastify = Fastify()
  await fastify.register(compressPlugin, {
    global: true,
    encodings: ['gzip', 'deflate', 'br']
  })

  fastify.get('/', (_request, reply) => {
    reply
      .type('text/plain')
      .compress(createReadStream('./package.json'))
  })

  const response = await fastify.inject({
    url: '/',
    method: 'GET',
    headers: {
      'accept-encoding': 'hello,gzip,br'
    }
  })

  const file = readFileSync('./package.json', 'utf8')
  const payload = zlib.gunzipSync(response.rawPayload)
  t.assert.equal(response.headers.vary, 'accept-encoding')
  t.assert.equal(response.headers['content-encoding'], 'gzip')
  t.assert.equal(payload.toString('utf-8'), file)
})

test('It should sort and follow custom `requestEncodings` options', async (t) => {
  t.plan(3)

  const fastify = Fastify()
  await fastify.register(compressPlugin, {
    global: true,
    requestEncodings: ['gzip', 'br']
  })

  fastify.get('/', (_request, reply) => {
    reply
      .type('text/plain')
      .compress(createReadStream('./package.json'))
  })

  const response = await fastify.inject({
    url: '/',
    method: 'GET',
    headers: {
      'accept-encoding': 'hello,gzip,br'
    }
  })
  const file = readFileSync('./package.json', 'utf8')
  const payload = zlib.brotliDecompressSync(response.rawPayload)
  t.assert.equal(response.headers.vary, 'accept-encoding')
  t.assert.equal(response.headers['content-encoding'], 'br')
  t.assert.equal(payload.toString('utf-8'), file)
})

describe('It should uncompress data when `Accept-Encoding` request header is missing :', async () => {
  test('using the fallback Node.js `zlib.createInflate()` method', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      inflateIfDeflated: true,
      threshold: 0,
      zlib: true // will trigger a fallback on the default zlib.createInflate
    })

    const json = { hello: 'world' }
    fastify.get('/', (_request, reply) => {
      reply.send(zlib.deflateSync(JSON.stringify(json)))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET'
    })
    t.assert.equal(response.statusCode, 200)
    t.assert.ok(!response.headers.vary)
    t.assert.ok(!response.headers['content-encoding'])
    t.assert.deepEqual(JSON.parse('' + response.payload), json)
  })

  test('using the fallback Node.js `zlib.createGunzip()` method', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      inflateIfDeflated: true,
      threshold: 0,
      zlib: true // will trigger a fallback on the default zlib.createGunzip
    })

    const json = { hello: 'world' }
    fastify.get('/', (_request, reply) => {
      reply.send(zlib.gzipSync(JSON.stringify(json)))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET'
    })
    t.assert.equal(response.statusCode, 200)
    t.assert.ok(!response.headers.vary)
    t.assert.ok(!response.headers['content-encoding'])
    t.assert.deepEqual(JSON.parse('' + response.payload), json)
  })

  test('when the data is a deflated Buffer', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      inflateIfDeflated: true,
      threshold: 0
    })

    const json = { hello: 'world' }
    fastify.get('/', (_request, reply) => {
      reply.send(zlib.deflateSync(JSON.stringify(json)))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET'
    })
    t.assert.equal(response.statusCode, 200)
    t.assert.ok(!response.headers.vary)
    t.assert.ok(!response.headers['content-encoding'])
    t.assert.deepEqual(JSON.parse('' + response.payload), json)
  })

  test('when the data is a gzipped Buffer', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      inflateIfDeflated: true,
      threshold: 0
    })

    const json = { hello: 'world' }
    fastify.get('/', (_request, reply) => {
      reply.send(zlib.gzipSync(JSON.stringify(json)))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET'
    })
    t.assert.equal(response.statusCode, 200)
    t.assert.ok(!response.headers.vary)
    t.assert.ok(!response.headers['content-encoding'])
    t.assert.deepEqual(JSON.parse('' + response.payload), json)
  })

  test('when the data is a deflated Stream', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      inflateIfDeflated: true,
      threshold: 0
    })

    fastify.get('/', (_request, reply) => {
      reply.send(
        createReadStream('./package.json')
          .pipe(zlib.createDeflate())
      )
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET'
    })
    const file = readFileSync('./package.json', 'utf8')
    t.assert.equal(response.statusCode, 200)
    t.assert.ok(!response.headers.vary)
    t.assert.ok(!response.headers['content-encoding'])
    t.assert.equal(response.rawPayload.toString('utf-8'), file)
  })

  test('when the data is a gzipped Stream', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      inflateIfDeflated: true,
      threshold: 0
    })

    fastify.get('/', (_request, reply) => {
      reply.send(
        createReadStream('./package.json')
          .pipe(zlib.createGzip())
      )
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET'
    })
    const file = readFileSync('./package.json', 'utf8')
    t.assert.equal(response.statusCode, 200)
    t.assert.ok(!response.headers.vary)
    t.assert.ok(!response.headers['content-encoding'])
    t.assert.equal(response.rawPayload.toString('utf-8'), file)
  })

  test('when the data has been compressed multiple times', async (t) => {
    t.plan(4)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      inflateIfDeflated: true,
      threshold: 0
    })

    const json = { hello: 'world' }
    fastify.get('/', (_request, reply) => {
      reply.send(
        [0, 1, 2, 3, 4, 5, 6].reduce(
          (x) => zlib.gzipSync(x), JSON.stringify(json)
        )
      )
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET'
    })
    t.assert.equal(response.statusCode, 200)
    t.assert.ok(!response.headers.vary)
    t.assert.ok(!response.headers['content-encoding'])
    t.assert.deepEqual(JSON.parse('' + response.payload), json)
  })
})

describe('When `onUnsupportedEncoding` is set and the `Accept-Encoding` request header value is an unsupported encoding', async () => {
  test('it should call the defined `onUnsupportedEncoding()` method', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      onUnsupportedEncoding: (encoding, _request, reply) => {
        reply.code(406)
        return JSON.stringify({ hello: encoding })
      }
    })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'hello'
      }
    })
    t.assert.equal(response.statusCode, 406)
    t.assert.ok(!response.headers.vary)
    t.assert.deepEqual(JSON.parse(response.payload), { hello: 'hello' })
  })

  test('it should call the defined `onUnsupportedEncoding()` method and throw an error', async (t) => {
    t.plan(2)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      onUnsupportedEncoding: (_encoding, _request, reply) => {
        reply.code(406)
        throw new Error('testing error')
      }
    })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'hello'
      }
    })
    t.assert.equal(response.statusCode, 406)
    t.assert.deepEqual(JSON.parse(response.payload), {
      error: 'Not Acceptable',
      message: 'testing error',
      statusCode: 406
    })
  })
})

describe('It should error :', async () => {
  test('when `encodings` array is empty', async (t) => {
    t.plan(1)

    const fastify = Fastify()
    fastify.register(compressPlugin, { encodings: [] })
    await t.assert.rejects(async () => fastify.ready(), {
      name: 'Error',
      message: 'The `encodings` option array must have at least 1 item.'
    })
  })

  test('when no entries in `encodings` are supported', (t) => {
    t.plan(1)

    const fastify = Fastify()
    fastify.register(compressPlugin, {
      encodings: ['(not-a-real-encoding)']
    })

    t.assert.rejects(async () => fastify.ready(), {
      name: 'Error',
      message: 'None of the passed `encodings` were supported — compression not possible.'
    })
  })
})

test('It should return an error when using `reply.compress()` with a missing payload', async (t) => {
  t.plan(2)

  const fastify = Fastify()
  await fastify.register(compressPlugin, { global: true })

  fastify.get('/', (_request, reply) => {
    reply.compress()
  })

  const response = await fastify.inject({
    url: '/',
    method: 'GET'
  })
  const payload = JSON.parse(response.payload)
  t.assert.equal(response.statusCode, 500)
  t.assert.deepEqual({
    error: 'Internal Server Error',
    message: 'Internal server error',
    statusCode: 500
  }, payload)
})

const defaultSupportedContentTypes = [
  'application/json',
  'application/json; charset=utf-8',
  'application/graphql-response+json',
  'application/graphql-response+json; charset=utf-8',
  'application/xml',
  'application/xml; charset=utf-8',
  'octet-stream',
  'text/xml',
  'text/xml; charset=utf-8'
]

for (const contentType of defaultSupportedContentTypes) {
  test(`It should compress data if content-type is supported by default, ${contentType}`, async (t) => {
    t.plan(3)
    const fastify = Fastify()
    await fastify.register(compressPlugin)

    fastify.get('/', (_request, reply) => {
      reply
        .type(contentType)
        .send(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(response.headers.vary, 'accept-encoding')
    t.assert.equal(response.headers['content-encoding'], 'gzip')
    t.assert.equal(payload.toString('utf-8'), file)
  })
}

const notByDefaultSupportedContentTypes = [
  'application/fastify',
  'text/event-stream'
]

for (const contentType of notByDefaultSupportedContentTypes) {
  test(`It should not compress data if content-type is not supported by default, ${contentType}`, async (t) => {
    t.plan(3)
    const fastify = Fastify()
    await fastify.register(compressPlugin)

    fastify.get('/', (_request, reply) => {
      reply
        .type(contentType)
        .send(createReadStream('./package.json'))
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    const file = readFileSync('./package.json', 'utf8')
    t.assert.ok(!response.headers.vary)
    t.assert.ok(!response.headers['content-encoding'])
    t.assert.equal(response.rawPayload.toString('utf-8'), file)
  })
}

test('It should support separate globalCompression and globalDecompression settings', async (t) => {
  t.plan(3)

  // Test case: disable compression but enable decompression globally
  const fastify = Fastify()
  await fastify.register(compressPlugin, {
    globalCompression: false,
    globalDecompression: true
  })

  const testData = { message: 'test data for decompression only' }

  fastify.get('/', (request, reply) => {
    reply.send(testData)
  })

  // Test that compression is disabled
  const getResponse = await fastify.inject({
    url: '/',
    method: 'GET',
    headers: {
      'accept-encoding': 'gzip, deflate, br'
    }
  })

  t.assert.equal(getResponse.statusCode, 200)
  // No compression should happen since globalCompression is false
  t.assert.equal(getResponse.headers['content-encoding'], undefined)
  t.assert.deepEqual(getResponse.json(), testData)
})

test('It should enable decompression when globalDecompression is true', async (t) => {
  t.plan(2)

  // Test case: enable decompression globally
  const fastify = Fastify()
  await fastify.register(compressPlugin, {
    globalCompression: false,
    globalDecompression: true
  })

  // Create a compressed request payload to test decompression
  const compressedPayload = zlib.gzipSync(JSON.stringify({ input: 'compressed data' }))

  fastify.post('/', (request, reply) => {
    // This should be decompressed automatically
    reply.send({ received: request.body })
  })

  // Test that decompression is enabled
  const postResponse = await fastify.inject({
    url: '/',
    method: 'POST',
    headers: {
      'content-encoding': 'gzip',
      'content-type': 'application/json'
    },
    payload: compressedPayload
  })

  t.assert.equal(postResponse.statusCode, 200)
  // Decompression should work since globalDecompression is true
  t.assert.deepEqual(postResponse.json(), { received: { input: 'compressed data' } })
})

test('It should fall back to global option when specific options are not provided', async (t) => {
  t.plan(2)

  // Test that global: false affects both compression and decompression
  const fastify = Fastify()
  await fastify.register(compressPlugin, {
    global: false
  })

  const testData = { message: 'test data' }

  fastify.get('/', (request, reply) => {
    reply.send(testData)
  })

  const response = await fastify.inject({
    url: '/',
    method: 'GET',
    headers: {
      'accept-encoding': 'gzip, deflate, br'
    }
  })

  t.assert.equal(response.statusCode, 200)
  // No compression should happen since global is false
  t.assert.equal(response.headers['content-encoding'], undefined)
})

test('It should demonstrate globalCompression overrides global setting', async (t) => {
  t.plan(2)

  // Test that globalCompression: true overrides global: false
  const fastify = Fastify()
  await fastify.register(compressPlugin, {
    global: false,
    globalCompression: true,
    threshold: 0
  })

  fastify.get('/', (request, reply) => {
    reply.send({ message: 'globalCompression overrides global' })
  })

  const response = await fastify.inject({
    url: '/',
    method: 'GET',
    headers: { 'accept-encoding': 'gzip' }
  })

  t.assert.equal(response.statusCode, 200)
  t.assert.equal(response.headers['content-encoding'], 'gzip') // Compression enabled despite global: false
})

test('It should demonstrate globalDecompression controls decompression independently', async (t) => {
  t.plan(2)

  // Test globalDecompression: false disables decompression even with global: true
  const fastify = Fastify()
  await fastify.register(compressPlugin, {
    global: true,
    globalDecompression: false
  })

  const compressedPayload = zlib.gzipSync(JSON.stringify({ test: 'decompression' }))

  fastify.post('/', (request, reply) => {
    reply.send({ received: request.body })
  })

  const response = await fastify.inject({
    url: '/',
    method: 'POST',
    headers: {
      'content-encoding': 'gzip',
      'content-type': 'application/json'
    },
    payload: compressedPayload
  })

  // Should get 400 error since decompression is disabled and compressed data can't be parsed
  t.assert.equal(response.statusCode, 400)
  t.assert.ok(response.body.includes('Content-Length') || response.body.includes('Bad Request'))
})

describe('Range Responses', () => {
  test('it should not compress 206 Partial Content responses', async (t) => {
    t.plan(4)
    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    fastify.get('/partial', (request, reply) => {
      reply
        .status(206)
        .header('Content-Type', 'text/plain')
        .header('Content-Range', 'bytes 0-4/12')
        .header('Content-Length', '5')
        .send('hello')
    })

    const response = await fastify.inject({
      url: '/partial',
      method: 'GET',
      headers: { 'accept-encoding': 'gzip' }
    })

    t.assert.equal(response.statusCode, 206)
    t.assert.equal(response.headers['content-encoding'], undefined)
    t.assert.equal(response.headers['content-range'], 'bytes 0-4/12')
    t.assert.equal(response.body, 'hello')
  })

  test('it should not compress responses carrying a Content-Range header', async (t) => {
    t.plan(4)
    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    fastify.get('/content-range', (request, reply) => {
      reply
        .header('Content-Type', 'text/plain')
        .header('Content-Range', 'bytes 0-4/12')
        .header('Content-Length', '5')
        .send('hello')
    })

    const response = await fastify.inject({
      url: '/content-range',
      method: 'GET',
      headers: { 'accept-encoding': 'gzip' }
    })

    t.assert.equal(response.statusCode, 200)
    t.assert.equal(response.headers['content-encoding'], undefined)
    t.assert.equal(response.headers['content-range'], 'bytes 0-4/12')
    t.assert.equal(response.body, 'hello')
  })
})

describe('When a stream payload has a known `Content-Length` :', async () => {
  const small = 'a'.repeat(100)
  const large = 'a'.repeat(2048)

  function webStream (data) {
    return new WebReadableStream({
      start (controller) {
        controller.enqueue(new TextEncoder().encode(data))
        controller.close()
      }
    })
  }

  for (const [kind, createStream] of [
    ['Node.js stream', (data) => Readable.from([data])],
    ['web ReadableStream', webStream]
  ]) {
    for (const useCompress of [false, true]) {
      const path = useCompress ? 'using `reply.compress()`' : 'using `onSend` hook'

      test(`it should not compress a ${kind} below \`threshold\`, ${path}`, async (t) => {
        t.plan(4)

        const fastify = Fastify()
        await fastify.register(compressPlugin, { threshold: 1024 })

        fastify.get('/', (_request, reply) => {
          reply
            .type('text/plain')
            .header('content-length', small.length)
          return useCompress ? reply.compress(createStream(small)) : createStream(small)
        })

        const response = await fastify.inject({ url: '/', headers: { 'accept-encoding': 'gzip' } })
        t.assert.equal(response.headers['content-encoding'], undefined)
        t.assert.equal(response.headers['content-length'], String(small.length))
        t.assert.equal(response.headers.vary, undefined)
        t.assert.equal(response.payload, small)
      })

      test(`it should compress a ${kind} at or above \`threshold\`, ${path}`, async (t) => {
        t.plan(3)

        const fastify = Fastify()
        await fastify.register(compressPlugin, { threshold: 1024 })

        fastify.get('/', (_request, reply) => {
          reply
            .type('text/plain')
            .header('content-length', large.length)
          return useCompress ? reply.compress(createStream(large)) : createStream(large)
        })

        const response = await fastify.inject({ url: '/', headers: { 'accept-encoding': 'gzip' } })
        t.assert.equal(response.headers['content-encoding'], 'gzip')
        t.assert.equal(response.headers['content-length'], undefined)
        t.assert.equal(zlib.gunzipSync(response.rawPayload).toString(), large)
      })

      test(`it should still compress a small ${kind} without \`Content-Length\`, ${path}`, async (t) => {
        t.plan(2)

        const fastify = Fastify()
        await fastify.register(compressPlugin, { threshold: 1024 })

        fastify.get('/', (_request, reply) => {
          reply.type('text/plain')
          return useCompress ? reply.compress(createStream(small)) : createStream(small)
        })

        const response = await fastify.inject({ url: '/', headers: { 'accept-encoding': 'gzip' } })
        t.assert.equal(response.headers['content-encoding'], 'gzip')
        t.assert.equal(zlib.gunzipSync(response.rawPayload).toString(), small)
      })
    }
  }

  test('it should not compress a fetch `Response` whose `Content-Length` is below `threshold`', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 1024 })

    fastify.get('/', () => new Response(webStream(small), {
      headers: { 'content-type': 'text/plain', 'content-length': String(small.length) }
    }))

    const response = await fastify.inject({ url: '/', headers: { 'accept-encoding': 'gzip' } })
    t.assert.equal(response.headers['content-encoding'], undefined)
    t.assert.equal(response.headers['content-length'], String(small.length))
    t.assert.equal(response.payload, small)
  })
})

describe('When the reply `Cache-Control` header has the `no-transform` directive :', async () => {
  const data = 'a'.repeat(2048)

  for (const useCompress of [false, true]) {
    const path = useCompress ? 'using `reply.compress()`' : 'using `onSend` hook'

    test(`it should compress by default, ${path}`, async (t) => {
      t.plan(2)

      const fastify = Fastify()
      await fastify.register(compressPlugin, { threshold: 0 })

      fastify.get('/', (_request, reply) => {
        reply
          .type('text/plain')
          .header('cache-control', 'public, no-transform')
        return useCompress ? reply.compress(Readable.from([data])) : Readable.from([data])
      })

      const response = await fastify.inject({ url: '/', headers: { 'accept-encoding': 'gzip' } })
      t.assert.equal(response.headers['content-encoding'], 'gzip')
      t.assert.equal(zlib.gunzipSync(response.rawPayload).toString(), data)
    })
  }

  for (const useCompress of [false, true]) {
    const path = useCompress ? 'using `reply.compress()`' : 'using `onSend` hook'

    for (const cacheControl of ['no-transform', 'public, max-age=60, No-Transform', ['public', 'no-transform']]) {
      test(`it should not compress with \`${cacheControl}\`, ${path}`, async (t) => {
        t.plan(3)

        const fastify = Fastify()
        await fastify.register(compressPlugin, { threshold: 0, respectNoTransform: true })

        fastify.get('/', (_request, reply) => {
          reply
            .type('text/plain')
            .header('cache-control', cacheControl)
          return useCompress ? reply.compress(Readable.from([data])) : Readable.from([data])
        })

        const response = await fastify.inject({ url: '/', headers: { 'accept-encoding': 'gzip' } })
        t.assert.equal(response.headers['content-encoding'], undefined)
        t.assert.equal(response.headers.vary, undefined)
        t.assert.equal(response.payload, data)
      })
    }

    for (const cacheControl of ['x-no-transform', 'no-transform-later', 'private="no-transform"', 'max-age=60']) {
      test(`it should compress with \`${cacheControl}\`, ${path}`, async (t) => {
        t.plan(2)

        const fastify = Fastify()
        await fastify.register(compressPlugin, { threshold: 0, respectNoTransform: true })

        fastify.get('/', (_request, reply) => {
          reply
            .type('text/plain')
            .header('cache-control', cacheControl)
          return useCompress ? reply.compress(data) : data
        })

        const response = await fastify.inject({ url: '/', headers: { 'accept-encoding': 'gzip' } })
        t.assert.equal(response.headers['content-encoding'], 'gzip')
        t.assert.equal(zlib.gunzipSync(response.rawPayload).toString(), data)
      })
    }
  }

  test('it should not compress a fetch `Response` carrying `no-transform`, using `reply.compress()`', async (t) => {
    t.plan(3)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: false, respectNoTransform: true })

    fastify.get('/', (_request, reply) => {
      reply.compress(new Response(data, {
        headers: { 'content-type': 'text/plain', 'cache-control': 'no-transform' }
      }))
    })

    const response = await fastify.inject({ url: '/', headers: { 'accept-encoding': 'gzip' } })
    t.assert.equal(response.headers['content-encoding'], undefined)
    t.assert.equal(response.headers['cache-control'], 'no-transform')
    t.assert.equal(response.payload, data)
  })

  test('it should not inflate a compressed payload when `inflateIfDeflated` is `true`', async (t) => {
    t.plan(2)

    const gzipped = zlib.gzipSync(data)
    const fastify = Fastify()
    await fastify.register(compressPlugin, { inflateIfDeflated: true, respectNoTransform: true })

    fastify.get('/', (_request, reply) => {
      reply
        .type('application/octet-stream')
        .header('cache-control', 'no-transform')
      return Readable.from([gzipped])
    })

    const response = await fastify.inject({ url: '/', headers: { 'x-no-compression': true } })
    t.assert.equal(response.headers['content-encoding'], undefined)
    t.assert.deepEqual(response.rawPayload, gzipped)
  })

  test('it should handle array content-type without throwing (non-compressible)', async (t) => {
    t.plan(2)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    fastify.get('/', (_request, reply) => {
      reply.raw.setHeader('content-type', ['application/force-download'])
      return Readable.from(['hello world'])
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    t.assert.equal(response.headers['content-encoding'], undefined)
    t.assert.equal(response.payload, 'hello world')
  })

  test('it should handle array content-type without throwing (compressible)', async (t) => {
    t.plan(2)

    const fastify = Fastify()
    await fastify.register(compressPlugin, { threshold: 0 })

    fastify.get('/', (_request, reply) => {
      reply.raw.setHeader('content-type', ['text/plain'])
      return Readable.from(['hello world'])
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    t.assert.equal(response.headers['content-encoding'], 'gzip')
    const payload = zlib.gunzipSync(response.rawPayload)
    t.assert.equal(payload.toString('utf-8'), 'hello world')
  })
})

describe('When compression is skipped but a supported encoding is negotiable and `onUnsupportedEncoding` is defined :', async () => {
  test('it should not call `onUnsupportedEncoding()` on `x-no-compression` header', async (t) => {
    t.plan(2)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      onUnsupportedEncoding: (encoding, _request, reply) => {
        reply.code(406)
        return JSON.stringify({ hello: encoding })
      }
    })

    fastify.get('/', (_request, reply) => {
      reply
        .header('Content-Type', 'text/plain')
        .send('hello')
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip',
        'x-no-compression': 'true'
      }
    })
    t.assert.equal(response.statusCode, 200)
    t.assert.equal(response.payload, 'hello')
  })

  test('it should not call `onUnsupportedEncoding()` on a non-compressible content type', async (t) => {
    t.plan(2)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      onUnsupportedEncoding: (encoding, _request, reply) => {
        reply.code(406)
        return JSON.stringify({ hello: encoding })
      }
    })

    fastify.get('/', (_request, reply) => {
      reply
        .header('Content-Type', 'image/png')
        .send('hello')
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    t.assert.equal(response.statusCode, 200)
    t.assert.equal(response.payload, 'hello')
  })

  test('it should not call `onUnsupportedEncoding()` on a partial content response', async (t) => {
    t.plan(2)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      onUnsupportedEncoding: (encoding, _request, reply) => {
        reply.code(406)
        return JSON.stringify({ hello: encoding })
      }
    })

    fastify.get('/', (_request, reply) => {
      reply
        .code(206)
        .header('Content-Type', 'text/plain')
        .header('Content-Range', 'bytes 0-4/10')
        .send('hello')
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    t.assert.equal(response.statusCode, 206)
    t.assert.equal(response.payload, 'hello')
  })

  test('it should not call `onUnsupportedEncoding()` on `x-no-compression` header when using `reply.compress()`', async (t) => {
    t.plan(2)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: false,
      onUnsupportedEncoding: (encoding, _request, reply) => {
        reply.code(406)
        return JSON.stringify({ hello: encoding })
      }
    })

    fastify.get('/', (_request, reply) => {
      reply
        .header('Content-Type', 'text/plain')
        .compress('hello')
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip',
        'x-no-compression': 'true'
      }
    })
    t.assert.equal(response.statusCode, 200)
    t.assert.equal(response.payload, 'hello')
  })

  test('it should not call `onUnsupportedEncoding()` on a non-compressible content type when using `reply.compress()`', async (t) => {
    t.plan(2)

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: false,
      onUnsupportedEncoding: (encoding, _request, reply) => {
        reply.code(406)
        return JSON.stringify({ hello: encoding })
      }
    })

    fastify.get('/', (_request, reply) => {
      reply
        .header('Content-Type', 'image/png')
        .compress('hello')
    })

    const response = await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    t.assert.equal(response.statusCode, 200)
    t.assert.equal(response.payload, 'hello')
  })
})
