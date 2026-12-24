'use strict'

const { test, describe } = require('node:test')
const { createReadStream, readFile, readFileSync } = require('node:fs')
const zlib = require('node:zlib')
const Fastify = require('fastify')
const compressPlugin = require('../index')

describe('When using routes `compress` settings :', async () => {
  test('it should compress data using the route custom provided `createDeflate` method', async (t) => {
    t.plan(12)
    const equal = t.assert.equal

    let usedCustomGlobal = false
    let usedCustom = false
    const customZlibGlobal = { createDeflate: () => (usedCustomGlobal = true) && zlib.createDeflate() }
    const customZlib = { createDeflate: () => (usedCustom = true) && zlib.createDeflate() }

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true, zlib: customZlibGlobal })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    fastify.get('/custom', {
      compress: { zlib: customZlib }
    }, (_request, reply) => {
      reply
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
      equal(usedCustom, false)
      equal(usedCustomGlobal, true)

      const file = readFileSync('./package.json', 'utf8')
      const payload = zlib.inflateSync(response.rawPayload)
      equal(response.headers.vary, 'accept-encoding')
      equal(response.headers['content-encoding'], 'deflate')
      t.assert.ok(!response.headers['content-length'], 'no content length')
      equal(payload.toString('utf-8'), file)

      usedCustom = false
      usedCustomGlobal = false
    })

    const response = await fastify.inject({
      url: '/custom',
      method: 'GET',
      headers: {
        'accept-encoding': 'deflate'
      }
    })
    equal(usedCustom, true)
    equal(usedCustomGlobal, false)

    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.inflateSync(response.rawPayload)
    equal(response.headers.vary, 'accept-encoding')
    equal(response.headers['content-encoding'], 'deflate')
    t.assert.ok(!response.headers['content-length'], 'no content length')
    equal(payload.toString('utf-8'), file)
  })

  test('it should compress data using the route custom provided `createGzip` method', async (t) => {
    t.plan(10)
    const equal = t.assert.equal

    let usedCustomGlobal = false
    let usedCustom = false
    const customZlibGlobal = { createGzip: () => (usedCustomGlobal = true) && zlib.createGzip() }
    const customZlib = { createGzip: () => (usedCustom = true) && zlib.createGzip() }

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: false, zlib: customZlibGlobal })

    fastify.get('/', (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    fastify.get('/custom', { compress: { zlib: customZlib } }, (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    }).then((response) => {
      equal(usedCustom, false)
      equal(usedCustomGlobal, true)

      const file = readFileSync('./package.json', 'utf8')
      const payload = zlib.gunzipSync(response.rawPayload)
      equal(response.headers.vary, 'accept-encoding')
      equal(response.headers['content-encoding'], 'gzip')
      equal(payload.toString('utf-8'), file)

      usedCustom = false
      usedCustomGlobal = false
    })

    const response = await fastify.inject({
      url: '/custom',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    equal(usedCustom, true)
    equal(usedCustomGlobal, false)

    const file = readFileSync('./package.json', 'utf8')
    const payload = zlib.gunzipSync(response.rawPayload)
    equal(response.headers.vary, 'accept-encoding')
    equal(response.headers['content-encoding'], 'gzip')
    equal(payload.toString('utf-8'), file)
  })

  test('it should not compress data when `global` is `false` unless `compress` routes settings have been set up', async (t) => {
    t.plan(12)
    const equal = t.assert.equal

    let usedCustom = false
    const customZlib = { createGzip: () => (usedCustom = true) && zlib.createGzip() }

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: false })

    fastify.get('/', (_request, reply) => {
      // compress function should still be available
      t.assert.ok(typeof reply.compress === 'function')

      reply.send({ foo: 1 })
    })

    fastify.get('/custom', {
      compress: { zlib: customZlib }
    }, (_request, reply) => {
      reply
        .type('text/plain')
        .compress(createReadStream('./package.json'))
    })

    fastify.get('/standard', {
      compress: { threshold: 1 }
    }, (_request, reply) => {
      reply.send({ foo: 1 })
    })

    await fastify.inject({
      url: '/',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    }).then((response) => {
      t.assert.equal(usedCustom, false)
      t.assert.ok(!response.headers.vary)
      t.assert.ok(!response.headers['content-encoding'])
      t.assert.equal(response.rawPayload.toString('utf-8'), JSON.stringify({ foo: 1 }))

      usedCustom = false
    })

    await fastify.inject({
      url: '/custom',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    }).then((response) => {
      equal(usedCustom, true)

      const file = readFileSync('./package.json', 'utf8')
      const payload = zlib.gunzipSync(response.rawPayload)
      equal(response.headers.vary, 'accept-encoding')
      equal(response.headers['content-encoding'], 'gzip')
      equal(payload.toString('utf-8'), file)
    })

    const response = await fastify.inject({
      url: '/standard',
      method: 'GET',
      headers: {
        'accept-encoding': 'gzip'
      }
    })
    const payload = zlib.gunzipSync(response.rawPayload)
    equal(response.headers.vary, 'accept-encoding')
    equal(response.headers['content-encoding'], 'gzip')
    equal(payload.toString('utf-8'), JSON.stringify({ foo: 1 }))
  })

  test('it should not compress data when route `compress` option is set to `false`', async (t) => {
    t.plan(3)
    const equal = t.assert.equal
    const content = { message: 'Hello World!' }

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: false })

    fastify.get('/', {
      compress: false
    }, (_request, reply) => {
      reply.send(content)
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
    equal(response.rawPayload.toString('utf-8'), JSON.stringify(content))
  })

  test('it should throw an error on invalid route `compress` settings', async (t) => {
    t.plan(1)
    const equal = t.assert.equal

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: false })

    try {
      fastify.get('/', {
        compress: 'bad config'
      }, (_request, reply) => {
        reply.send('')
      })
    } catch (err) {
      equal(err.message, 'Unknown value for route compress configuration')
    }
  })
})

describe('When `compress.removeContentLengthHeader` is `false`, it should not remove `Content-Length` header :', async () => {
  test('using `reply.compress()`', async (t) => {
    t.plan(4)
    const equal = t.assert.equal

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true })

    fastify.get('/', {
      compress: { removeContentLengthHeader: false }
    }, (_request, reply) => {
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
    equal(response.headers.vary, 'accept-encoding')
    equal(response.headers['content-encoding'], 'deflate')
    equal(response.headers['content-length'], payload.length.toString())
    equal(payload.toString('utf-8'), file)
  })

  test('using `onSend` hook', async (t) => {
    t.plan(4)
    const equal = t.assert.equal

    const fastify = Fastify()
    await fastify.register(compressPlugin, { global: true })

    fastify.get('/', {
      compress: { removeContentLengthHeader: false }
    }, (_request, reply) => {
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
    equal(response.headers.vary, 'accept-encoding')
    equal(response.headers['content-encoding'], 'deflate')
    equal(response.headers['content-length'], payload.length.toString())
    equal(payload.toString('utf-8'), file)
  })
})

test('It should avoid to trigger `onSend` hook twice', async (t) => {
  t.plan(1)

  const server = Fastify()
  await server.register(compressPlugin, { threshold: 0 })

  await server.register(async function (server) {
    server.get('/', async () => {
      return { hi: true }
    })
  }, { prefix: '/test' })

  const response = await server.inject({
    url: '/test',
    method: 'GET',
    headers: {
      'accept-encoding': 'br'
    }
  })
  t.assert.deepEqual(JSON.parse(zlib.brotliDecompressSync(response.rawPayload)), { hi: true })
})

test('reply.compress should handle Fetch Response', async (t) => {
  t.plan(1)
  const fastify = Fastify()
  await fastify.register(compressPlugin, { global: true, threshold: 0 })
  fastify.get('/', (_req, reply) => {
    const r = new Response('from reply.compress', { headers: { 'content-type': 'text/plain' } })
    reply.compress(r)
  })
  const res = await fastify.inject({ url: '/', method: 'GET', headers: { 'accept-encoding': 'gzip' } })
  t.assert.equal(zlib.gunzipSync(res.rawPayload).toString('utf8'), 'from reply.compress')
})

test('reply.compress should preserve a Fetch Response status and headers', async (t) => {
  t.plan(4)
  const fastify = Fastify()
  await fastify.register(compressPlugin, { global: true, threshold: 0 })
  fastify.get('/', (_req, reply) => {
    reply.compress(new Response('from reply.compress', {
      status: 418,
      headers: { 'content-type': 'text/plain', 'x-custom': 'kept' }
    }))
  })
  const res = await fastify.inject({ url: '/', method: 'GET', headers: { 'accept-encoding': 'gzip' } })
  t.assert.equal(res.statusCode, 418)
  t.assert.equal(res.headers['content-type'], 'text/plain')
  t.assert.equal(res.headers['x-custom'], 'kept')
  t.assert.equal(zlib.gunzipSync(res.rawPayload).toString('utf8'), 'from reply.compress')
})

test('reply.compress should not compress a Fetch Response holding a non-compressible `Content-Type`', async (t) => {
  t.plan(2)
  const fastify = Fastify()
  await fastify.register(compressPlugin, { global: true, threshold: 0 })
  fastify.get('/', (_req, reply) => {
    reply.compress(new Response('data: from reply.compress\n\n', {
      headers: { 'content-type': 'text/event-stream' }
    }))
  })
  const res = await fastify.inject({ url: '/', method: 'GET', headers: { 'accept-encoding': 'gzip' } })
  t.assert.equal(res.headers['content-encoding'], undefined)
  t.assert.equal(res.rawPayload.toString('utf8'), 'data: from reply.compress\n\n')
})

test('reply.compress should send a bodyless Fetch Response as is', async (t) => {
  t.plan(2)
  const fastify = Fastify()
  await fastify.register(compressPlugin, { global: true, threshold: 0 })
  fastify.get('/', (_req, reply) => {
    reply.compress(new Response(null, { status: 204 }))
  })
  const res = await fastify.inject({ url: '/', method: 'GET', headers: { 'accept-encoding': 'gzip' } })
  t.assert.equal(res.statusCode, 204)
  t.assert.equal(res.rawPayload.length, 0)
})

test('reply.compress should handle Web ReadableStream', async (t) => {
  t.plan(1)
  const fastify = Fastify()
  await fastify.register(compressPlugin, { global: true, threshold: 0 })
  fastify.get('/', (_req, reply) => {
    const stream = new ReadableStream({
      start (controller) {
        controller.enqueue(Buffer.from('from webstream'))
        controller.close()
      }
    })
    reply.header('content-type', 'text/plain')
    reply.compress(stream)
  })
  const res = await fastify.inject({ url: '/', method: 'GET', headers: { 'accept-encoding': 'gzip' } })
  t.assert.equal(zlib.gunzipSync(res.rawPayload).toString('utf8'), 'from webstream')
})

describe('When a route defines partial `compress` settings :', async () => {
  test('it should preserve the global settings that the route does not override', async (t) => {
    t.plan(3)
    const equal = t.assert.equal

    const fastify = Fastify()
    await fastify.register(compressPlugin, {
      global: true,
      removeContentLengthHeader: false
    })

    // The route overrides `threshold` only: the global
    // `removeContentLengthHeader: false` must still apply
    fastify.get('/', {
      compress: { threshold: 0 }
    }, (_request, reply) => {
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
    const payload = zlib.inflateSync(response.rawPayload)
    equal(response.headers['content-encoding'], 'deflate')
    equal(response.headers['content-length'], payload.length.toString())
    equal(payload.toString('utf-8'), readFileSync('./package.json', 'utf8'))
  })
})

test('reply.compress should send the raw bytes of binary views and ArrayBuffers', async (t) => {
  t.plan(12)
  const bytes = Uint8Array.from({ length: 16 }, (_, i) => i + 1)
  const inputs = {
    uint8array: [bytes, Buffer.from(bytes)],
    uint16array: [new Uint16Array(bytes.buffer, 2, 4), Buffer.from(bytes.subarray(2, 10))],
    dataview: [new DataView(bytes.buffer, 4, 8), Buffer.from(bytes.subarray(4, 12))],
    arraybuffer: [bytes.buffer, Buffer.from(bytes)]
  }

  const fastify = Fastify()
  await fastify.register(compressPlugin, { global: true, threshold: 0 })
  for (const [name, [input]] of Object.entries(inputs)) {
    fastify.get(`/${name}`, (_req, reply) => {
      reply.compress(input)
    })
  }

  for (const [name, [, expected]] of Object.entries(inputs)) {
    const res = await fastify.inject({ url: `/${name}`, method: 'GET', headers: { 'accept-encoding': 'gzip' } })
    t.assert.equal(res.headers['content-encoding'], 'gzip', name)
    t.assert.deepStrictEqual(zlib.gunzipSync(res.rawPayload), expected, name)

    const identity = await fastify.inject({ url: `/${name}`, method: 'GET', headers: { 'accept-encoding': 'identity' } })
    t.assert.deepStrictEqual(identity.rawPayload, expected, name)
  }
})
