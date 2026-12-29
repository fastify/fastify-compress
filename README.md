# @fastify/compress

[![CI](https://github.com/fastify/fastify-compress/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/fastify/fastify-compress/actions/workflows/ci.yml)
[![NPM version](https://img.shields.io/npm/v/@fastify/compress.svg?style=flat)](https://www.npmjs.com/package/@fastify/compress)
[![neostandard javascript style](https://img.shields.io/badge/code_style-neostandard-brightgreen?style=flat)](https://github.com/neostandard/neostandard)

Adds compression utils to [the Fastify `reply` object](https://fastify.dev/docs/latest/Reference/Reply/#reply) and a hook to decompress requests payloads.
Supports `gzip`, `deflate`, `brotli`, and `zstd` (Node.js 22.15+/23.8+).

> ℹ️ Note: In large-scale scenarios, use a proxy like Nginx to handle response compression.

> ⚠ Warning: Since `@fastify/compress` version 4.x, payloads compressed with the `zip` algorithm are not automatically uncompressed. This plugin focuses on response compression, and `zip` is not in the [IANA Table of Content Encodings](https://www.iana.org/assignments/http-parameters/http-parameters.xml#content-coding).

## Install
```
npm i @fastify/compress
```

### Compatibility
| Plugin version | Fastify version |
| ---------------|-----------------|
| `>=10.x`       | `^6.x`          |
| `>=8.x <10.x`  | `^5.x`          |
| `>=6.x <8.x`   | `^4.x`          |
| `>=3.x <6.x`   | `^3.x`          |
| `^2.x`         | `^2.x`          |
| `>=0.x <2.x`   | `^1.x`          |


Please note that if a Fastify version is out of support, then so are the corresponding versions of this plugin
in the table above.
See [Fastify's LTS policy](https://github.com/fastify/fastify/blob/main/docs/Reference/LTS.md) for more details.


## Usage - Compress replies

This plugin adds two functionalities to Fastify: a compress utility and a global compression hook.

Currently, the following encoding tokens are supported, using the first acceptable token in this order:

1. `zstd` (Node.js 22.15+/23.8+)
2. `br`
3. `gzip`
4. `deflate`
5. `*` (no preference — `@fastify/compress` will use `gzip`)
6. `identity` (no compression)

If an unsupported encoding is received or the `'accept-encoding'` header is missing, the payload will not be compressed.
To return an error for unsupported encoding, use the `onUnsupportedEncoding` option.

The plugin compresses payloads based on `content-type`. If absent, it assumes `application/json`.

### Global hook
The global compression hook is enabled by default. To disable it, pass `{ global: false }`:
```js
await fastify.register(
  import('@fastify/compress'),
  { global: false }
)
```

If only compression or decompression is required, set the `globalCompression` or `globalDecompression` config flags to `false` respectively (both are `true` by default).

```js
await fastify.register(
  import('@fastify/compress'),
  // Disable compression but keep decompression enabled (default behavior for globalDecompression is true)
  { globalCompression: false }
)

// Disable decompression but keep compression enabled
await fastify.register(
  import('@fastify/compress'),
  { globalDecompression: false }
)
```

Fastify encapsulation can be used to set global compression but run it only in a subset of routes by wrapping them inside a plugin.

> ℹ️ Note: If using `@fastify/compress` plugin together with `@fastify/static` plugin, `@fastify/compress` must be registered (with *global hook*) **before** registering `@fastify/static`.

### Per Route options
Different compression options can be specified per route using the `compress` options in the route's configuration.
Setting `compress: false` on any route will disable compression on the route even if global compression is enabled.
```js
await fastify.register(
  import('@fastify/compress'),
  { global: false }
)

// only compress if the payload is above a certain size and use brotli
fastify.get('/custom-route', {
  compress: {
    inflateIfDeflated: true,
    threshold: 128,
    zlib: {
      createBrotliCompress: () => createYourCustomBrotliCompress(),
      createGzip: () => createYourCustomGzip(),
      createDeflate: () => createYourCustomDeflate()
    }
  }, (req, reply) => {
    // ...
  })
```

### `reply.compress`
This plugin adds a `compress` method to `reply` that compresses a stream or string based on the `accept-encoding` header. If a JS object is passed, it will be stringified to JSON.

The `compress` method uses per-route parameters if configured, otherwise it uses global parameters.

```js
import fs from 'node:fs'
import fastify from 'fastify'

const app = fastify()
await app.register(import('@fastify/compress'), { global: false })

app.get('/', (req, reply) => {
  reply
    .type('text/plain')
    .compress(fs.createReadStream('./package.json'))
})

await app.listen({ port: 3000 })
```

It's also possible to pass a Fetch API `Response` object or a Web `ReadableStream`. The plugin will automatically extract the body stream from the `Response` or convert the Web stream to a Node.js `Readable` behind the scenes.

```js
import fastify from 'fastify'

const app = fastify()
await app.register(import('@fastify/compress'), { global: true })

app.get('/', async (req, reply) => {
  const resp = new Response('Hello from Fetch Response')
  reply.compress(resp)
})
```

```js
app.get('/', async (req, reply) => {
  return new Response('Hello from Fetch Response')
})
```

```js
app.get('/', (req, reply) => {
  const stream = new ReadableStream({
    start (controller) {
      controller.enqueue(new TextEncoder().encode('Hello from Web ReadableStream'))
      controller.close()
    }
  })

  reply.header('content-type', 'text/plain')
  reply.compress(stream)
})
```

## Compress Options

### threshold
The minimum byte size for compressing buffered payloads, such as a `string` or a `Buffer`. Defaults to `1024`.

Stream payloads, whose size is usually unknown, are compressed whatever their size, unless the reply
carries a `Content-Length` header below the threshold, as proxied responses often do. Such streams are
sent uncompressed, with their `Content-Length` header left in place.

```js
await fastify.register(
  import('@fastify/compress'),
  { threshold: 2048 }
)
```
### syncThreshold
The maximum byte size for compressing a response synchronously. Defaults to a value derived
from `os.availableParallelism()`, between `4096` and `65536`.

Payloads that are already fully in memory (a `string` or a `Buffer`) and are not larger than
`syncThreshold` are compressed in one call instead of being pushed through a compression
stream. This is faster for small responses — a per-response zlib stream costs more in setup
and scheduling than the compression itself at these sizes — and it uses much less memory
while the response is in flight, since no zlib context is allocated and the source payload
is released immediately.

Larger payloads, streams, [web `ReadableStream`s](#supported-payload-types) and fetch
`Response`s always use the streaming path, so the event loop is never held for long. Set
`syncThreshold` to `0` to compress every response through the streaming path.

```js
await fastify.register(
  import('@fastify/compress'),
  { syncThreshold: 65536 }
)
```

#### How the default is chosen

The streaming path hands compression to libuv's threadpool, so it only pays off when there
are spare cores to overlap that work with the event loop. The more cores are available for
that overlap, the smaller the payload at which streaming starts to win, so the default
shrinks as the host gets wider:

| cores reported | default |
| --- | --- |
| 1 | `65536` |
| 2 | `8192` |
| 3 or more | `4096` |

The scale stops at four because libuv's threadpool defaults to four threads: beyond that,
extra cores cannot compress any more responses in parallel. The value is computed once at
startup and is always overridden by an explicit `syncThreshold`.

The memory saving does not depend on payload size — it comes from not allocating a zlib
context per in-flight response — so it is retained in full even at the lowest default.

#### Raising it on CPU-constrained deployments

Since libuv 1.49 (Node.js 22.12), `os.availableParallelism()` accounts for a cgroup CPU
quota, so a container limited to whole cores reports those rather than the host's and gets
an appropriate default on its own. Two cases still read as a wide host and so get the
smallest default:

| deployment | reported | why |
| --- | --- | --- |
| Node.js before 22.12 | host cores | the quota is not consulted at all |
| a quota below one core, e.g. Kubernetes `cpu: 500m` | host cores | the quota floors to zero and falls back to the host count |

Both are precisely the deployments that benefit most from compressing synchronously: with
little or no spare CPU, there is nothing for the streaming path to overlap with. Quotas are
also floored rather than rounded, so `cpu: 2500m` reports two cores.

If either applies to you, set `syncThreshold` explicitly:

```js
await fastify.register(
  import('@fastify/compress'),
  // a container pinned to ~1 CPU behaves like a single core host
  { syncThreshold: 65536 }
)
```

The default is biased towards the low end on purpose: choosing too low a value only forgoes
part of the possible throughput gain, while choosing too high a value costs considerably
more than it can ever return.

Because the compressed size is known upfront, responses compressed synchronously carry an
accurate `Content-Length` instead of being sent with chunked transfer encoding. Replies that
already carry a `Content-Length` the plugin has been asked to keep
(see [removeContentLengthHeader](#manage-content-length-header-removal-with-removecontentlengthheader))
use the streaming path so the provided value is preserved.

### flushOnIdle
Flush the compressor every time a stream payload pauses, so that the data written so far reaches the
client right away instead of waiting for the compressor to gather more of it. Defaults to `false`.

Compressors buffer their input, which delays streamed responses whose chunks are meant to be shown as
soon as they are produced. A server-rendered page streamed with React, for example, sends its shell
first and the content of each Suspense boundary later on: without flushing, the client only gets them
once enough data has piled up, or at the very end of the response. This is common when compressing
responses proxied with [`@fastify/http-proxy`](https://github.com/fastify/fastify-http-proxy) or
[`@fastify/reply-from`](https://github.com/fastify/fastify-reply-from).

With `flushOnIdle` enabled, the compressor is flushed once the stream has no more data immediately
available, i.e. on the turn of the event loop that follows a burst of chunks. The chunks of a single
burst are flushed together, and a stream that ends right after a burst is not flushed on its own, so
the compression ratio of fast streams is barely affected. The flushes used (`Z_SYNC_FLUSH` for `gzip`
and `deflate`, `BROTLI_OPERATION_FLUSH` for `br` and `ZSTD_e_flush` for `zstd`) do not reset the
compression state. Note that the first 10 bytes of a stream are always held until they are all
available, to detect payloads that are already compressed.

The option only applies to stream payloads, including [web `ReadableStream`s](#supported-payload-types)
and fetch `Response`s: buffered payloads are compressed in one go. Compression streams of a custom
[`zlib`](#per-route-options) that do not implement `flush()` are not flushed.

```js
await fastify.register(
  import('@fastify/compress'),
  { flushOnIdle: true }
)
```

### customTypes
[mime-db](https://github.com/jshttp/mime-db) determines if a `content-type` should be compressed. Additional content types can be compressed via regex or a function.

```js
await fastify.register(
  import('@fastify/compress'),
  { customTypes: /x-protobuf$/ }
)
```

or

```js
await fastify.register(
  import('@fastify/compress'),
  { customTypes: contentType => contentType.endsWith('x-protobuf') }
)
```

### onUnsupportedEncoding
Set `onUnsupportedEncoding(encoding, request, reply)` to send a custom error response for unsupported encoding. The function can modify the reply and return a `string | Buffer | Stream | Error` payload.

```js
await fastify.register(
  import('@fastify/compress'),
  {
    onUnsupportedEncoding: (encoding, request, reply) => {
      reply.code(406)
      return 'We do not support the ' + encoding + ' encoding.'
    }
  }
)
```

### `Vary` header
`accept-encoding` is added to the `Vary` header of every response that the plugin compresses, and of every
response that it would compress for another request. This way caches do not send an uncompressed response,
stored for a client without `Accept-Encoding`, to clients that support compression.
Responses that are never compressed, for example because of their `content-type` or
[`threshold`](#threshold), are left as they are.

### Disable compression by header
Response compression can be disabled by an `x-no-compression` header in the request.

### respectNoTransform
Send responses whose `Cache-Control` header carries the
[`no-transform`](https://www.rfc-editor.org/rfc/rfc9111#section-5.2.2.6) directive as they are: they are
neither compressed, nor inflated by [`inflateIfDeflated`](#inflate-pre-compressed-bodies-for-clients-that-do-not-support-compression).
Defaults to `false`.

The directive forbids *intermediaries* from transforming the content, so enable this option when the
plugin compresses responses produced by another server, for example when proxying with
[`@fastify/http-proxy`](https://github.com/fastify/fastify-http-proxy) or
[`@fastify/reply-from`](https://github.com/fastify/fastify-reply-from). Leave it disabled when the
application produces the responses itself: an origin server may compress its own responses and still
mark them `no-transform`, to keep CDNs and other intermediaries from altering them.

```js
await fastify.register(
  import('@fastify/compress'),
  { respectNoTransform: true }
)
```

### Inflate pre-compressed bodies for clients that do not support compression
Optional feature to inflate pre-compressed data if the client does not include one of the supported compression types in its `accept-encoding` header.
```js
await fastify.register(
  import('@fastify/compress'),
  { inflateIfDeflated: true }
)

fastify.get('/file', (req, reply) =>
  // will inflate the file  on the way out for clients
  // that indicate they do not support compression
  reply.send(fs.createReadStream('./file.gz')))
```

### detectAlreadyCompressed
By default, `@fastify/compress` inspects the first bytes of a payload and skips compressing it when they carry a gzip or deflate signature, so an already-compressed body is passed through instead of being compressed twice. Set `detectAlreadyCompressed` to `false` to skip that check and always compress.

```js
await fastify.register(
  import('@fastify/compress'),
  { detectAlreadyCompressed: false }
)
```

The check reads a signature, not the actual contents, so an uncompressed payload whose leading bytes happen to match is passed through while the response still carries the negotiated `Content-Encoding`, and the client fails to decode it. The deflate signature is two bytes wide and 66 of the 65536 possible pairs match it, so roughly 1 in 993 payloads of arbitrary bytes — binary formats, encrypted blobs, random identifiers — trips this. Turning the check off removes that failure mode.

The check only applies to `Buffer` and stream payloads. A string is always compressed, since it cannot hold an already-compressed body.

Leave it on if the application ever serves payloads that are already gzip or deflate compressed: with the check off those are compressed a second time, and a client that decodes one layer gets the compressed bytes rather than the original.

### Customize encoding priority
By default, `@fastify/compress` prioritizes compression as described [here](#usage---compress-replies). Change this by passing an array of compression tokens to the `encodings` option:

```js
await fastify.register(
  import('@fastify/compress'),
  // Only support gzip and deflate, and prefer deflate to gzip
  { encodings: ['deflate', 'gzip'] }
)

// Example with zstd support (Node.js 22.15+/23.8+)
await fastify.register(
  import('@fastify/compress'),
  // Prefer zstd, fallback to brotli, then gzip
  { encodings: ['zstd', 'br', 'gzip'] }
)
```

### brotliOptions and zlibOptions
Compression can be tuned with `brotliOptions` and `zlibOptions`, which are passed directly to native node `zlib` methods. See [class definitions](https://nodejs.org/api/zlib.html#zlib_class_options).

```js
  server.register(fastifyCompress, {
    brotliOptions: {
      params: {
        [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT, // useful for APIs that primarily return text
        [zlib.constants.BROTLI_PARAM_QUALITY]: 4, // default is 4, max is 11, min is 0
      },
    },
    zlibOptions: {
      level: 6, // default is typically 6, max is 9, min is 0
    }
  });
```

### Manage `Content-Length` header removal with removeContentLengthHeader
By default, `@fastify/compress` removes the reply `Content-Length` header. Change this by setting `removeContentLengthHeader` to `false` globally or per route.

```js
  // Global plugin scope
  await server.register(fastifyCompress, { global: true, removeContentLengthHeader: false });

  // Route-specific scope
  fastify.get('/file', {
    compress: { removeContentLengthHeader: false }
  }, (req, reply) =>
    reply.compress(fs.createReadStream('./file.gz'))
  )
```

This option exists because the streaming path cannot know the compressed size upfront, so
the reply `Content-Length` would otherwise describe the uncompressed payload. Responses
taking the [synchronous path](#syncthreshold) do know the compressed size and always send an
accurate `Content-Length`; a reply that already carries a `Content-Length` and sets
`removeContentLengthHeader` to `false` is streamed instead, so the provided value is kept.

## Usage - Decompress request payloads
This plugin adds a `preParsing` hook to decompress the request payload based on the `content-encoding` request header.

Currently, the following encoding tokens are supported:

- `zstd` (Node.js 22.15+/23.8+)
- `br`
- `gzip`
- `deflate`

If an unsupported encoding or invalid payload is received, the plugin throws an error.

If the request header is missing, the plugin yields to the next hook.

### Supported payload types

The plugin supports compressing the following payload types:

- Strings and Buffers
- Node.js streams
- Response objects (from the Fetch API)
- ReadableStream objects (from the Web Streams API)

### Global hook

The global request decompression hook is enabled by default. To disable it, pass `{ global: false }`:
```js
await fastify.register(
  import('@fastify/compress'),
  { global: false }
)
```

Fastify encapsulation can be used to set global decompression but run it only in a subset of routes by wrapping them inside a plugin.

### Per Route options

Specify different decompression options per route using the `decompress` options in the route's configuration.
```js
await fastify.register(
  import('@fastify/compress'),
  { global: false }
)

// Always decompress using gzip
fastify.get('/custom-route', {
  decompress: {
    forceRequestEncoding: 'gzip',
    zlib: {
      createBrotliDecompress: () => createYourCustomBrotliDecompress(),
      createGunzip: () => createYourCustomGunzip(),
      createInflate: () => createYourCustomInflate()
    }
  }
}, (req, reply) => {
    // ...
  })
```

### requestEncodings

By default, `@fastify/compress` accepts all encodings specified [here](#usage---decompress-request-payloads). Change this by passing an array of compression tokens to the `requestEncodings` option:

```js
await fastify.register(
  import('@fastify/compress'),
  // Only support gzip
  { requestEncodings: ['gzip'] }
)

// Example with zstd support for request decompression (Node.js 22.15+/23.8+)
await fastify.register(
  import('@fastify/compress'),
  // Support zstd, brotli and gzip for request decompression
  { requestEncodings: ['zstd', 'br', 'gzip'] }
)
```

### forceRequestEncoding

By default, `@fastify/compress` chooses the decompression algorithm based on the `content-encoding` header.

One algorithm can be forced, and the header ignored, by providing the `forceRequestEncoding` option.

If the request payload is not compressed, `@fastify/compress` will try to decompress, resulting in an error.

### onUnsupportedRequestEncoding

The response error can be customized for unsupported request payload encoding by setting `onUnsupportedEncoding(request, encoding)` to a function that returns an error.

```js
await fastify.register(
  import('@fastify/compress'),
  {
     onUnsupportedRequestEncoding: (request, encoding) => {
      return {
        statusCode: 415,
        code: 'UNSUPPORTED',
        error: 'Unsupported Media Type',
        message: 'We do not support the ' + encoding + ' encoding.'
      }
    }
  }
)
```

### onInvalidRequestPayload

The response error can be customized for undetectable request payloads by setting `onInvalidRequestPayload(request, encoding)` to a function that returns an error.

```js
await fastify.register(
  import('@fastify/compress'),
  {
    onInvalidRequestPayload: (request, encoding, error) => {
      return {
        statusCode: 400,
        code: 'BAD_REQUEST',
        error: 'Bad Request',
        message: 'This is not a valid ' + encoding + ' encoded payload: ' + error.message
      }
    }
  }
)
```

## Acknowledgments

Past sponsors:
- LetzDoIt

## License

Licensed under [MIT](./LICENSE).
