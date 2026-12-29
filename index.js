'use strict'

const zlib = require('node:zlib')
const { inherits, format } = require('node:util')
const { pipeline, compose, Readable, PassThrough } = require('node:stream')

const fp = require('fastify-plugin')
const encodingNegotiator = require('@fastify/accept-negotiator')
const mimedb = require('mime-db')

const {
  computeSyncThreshold,
  isStream,
  isGzip,
  isDeflate,
  intoAsyncIterator,
  isWebReadableStream,
  isFetchResponse,
  webStreamToNodeReadable,
  unwrapFetchResponse,
  createPeekTransform,
  hasNoTransformDirective
} = require('./lib/utils')

// The default depends on how much parallelism the host offers, which cannot change while
// the process runs, so it is computed once here rather than per registration or per request
const defaultSyncThreshold = computeSyncThreshold()

const InvalidRequestEncodingError = createError('FST_CP_ERR_INVALID_CONTENT_ENCODING', 'Unsupported Content-Encoding: %s', 415)
const InvalidRequestCompressedPayloadError = createError('FST_CP_ERR_INVALID_CONTENT', 'Could not decompress the request payload using the provided encoding', 400)

function fastifyCompress (fastify, opts, next) {
  const globalCompressParams = processCompressParams(opts)
  const globalDecompressParams = processDecompressParams(opts)

  if (opts.encodings && opts.encodings.length < 1) {
    next(new Error('The `encodings` option array must have at least 1 item.'))
    return
  }

  if (opts.requestEncodings && opts.requestEncodings.length < 1) {
    next(new Error('The `requestEncodings` option array must have at least 1 item.'))
    return
  }

  if (globalCompressParams.encodings.length < 1) {
    next(new Error('None of the passed `encodings` were supported — compression not possible.'))
    return
  }

  if (globalDecompressParams.encodings.length < 1) {
    next(new Error('None of the passed `requestEncodings` were supported — request decompression not possible.'))
    return
  }

  if (globalDecompressParams.forceEncoding && !globalDecompressParams.encodings.includes(globalDecompressParams.forceEncoding)) {
    next(new Error(`Unsupported decompression encoding ${opts.forceRequestEncoding}.`))
    return
  }

  fastify.decorateReply('compress', null)

  // add onSend hook onto each route as needed
  fastify.addHook('onRoute', (routeOptions) => {
    // Manage compression options
    if (routeOptions.compress !== undefined) {
      if (typeof routeOptions.compress === 'object') {
        // Merge the raw options before processing them: merging the processed
        // params instead would let the defaults that processCompressParams()
        // fills in for options the route did not set override the global ones
        const mergedCompressParams = processCompressParams(
          Object.assign({}, opts, routeOptions.compress)
        )

        // if the current endpoint has a custom compress configuration ...
        buildRouteCompress(fastify, mergedCompressParams, routeOptions)
      } else if (routeOptions.compress === false) {
        // don't apply any compress settings
      } else {
        throw new Error('Unknown value for route compress configuration')
      }
    } else if (globalCompressParams.global) {
      // if the plugin is set globally (meaning that all the routes will be compressed)
      // As the endpoint, does not have a custom rateLimit configuration, use the global one.
      buildRouteCompress(fastify, globalCompressParams, routeOptions)
    } else {
      // if no options are specified and the plugin is not global, then we still want to decorate
      // the reply in this case
      buildRouteCompress(fastify, globalCompressParams, routeOptions, true)
    }

    // Manage decompression options
    if (routeOptions.decompress !== undefined) {
      if (typeof routeOptions.decompress === 'object') {
        // if the current endpoint has a custom compress configuration ...
        // Raw options are merged before processing for the same reason as above
        const mergedDecompressParams = processDecompressParams(
          Object.assign({}, opts, routeOptions.decompress)
        )

        buildRouteDecompress(fastify, mergedDecompressParams, routeOptions)
      } else if (routeOptions.decompress === false) {
        // don't apply any decompress settings
      } else {
        throw new Error('Unknown value for route decompress configuration')
      }
    } else if (globalDecompressParams.global) {
      // if the plugin is set globally (meaning that all the routes will be decompressed)
      // As the endpoint, does not have a custom rateLimit configuration, use the global one.
      buildRouteDecompress(fastify, globalDecompressParams, routeOptions)
    }
  })

  next()
}

const defaultCompressibleTypes = /^text\/(?!event-stream)|(?:\+|\/)json(?:;|$)|(?:\+|\/)text(?:;|$)|(?:\+|\/)xml(?:;|$)|octet-stream(?:;|$)/u
// Flushes that emit everything buffered so far without resetting the compression state,
// used by the `flushOnIdle` option. `Z_FULL_FLUSH`, the default of `flush()` for gzip and
// deflate, would reset the dictionary and hurt the compression ratio.
const idleFlushKinds = {
  br: zlib.constants.BROTLI_OPERATION_FLUSH,
  gzip: zlib.constants.Z_SYNC_FLUSH,
  deflate: zlib.constants.Z_SYNC_FLUSH,
  // `zlib.constants.ZSTD_e_flush` is only available on Node.js 22.15+/23.8+, like zstd itself
  zstd: zlib.constants.ZSTD_e_flush
}
const recommendedDefaultBrotliOptions = {
  params: {
    // Default of 4 as 11 has a heavy impact on performance.
    // https://blog.cloudflare.com/this-is-brotli-from-origin#testing
    [zlib.constants.BROTLI_PARAM_QUALITY]: 4
  }
}

function processCompressParams (opts) {
  /* c8 ignore next 3 */
  if (!opts) {
    return
  }

  const params = {
    global: (typeof opts.globalCompression === 'boolean')
      ? opts.globalCompression
      : (typeof opts.global === 'boolean') ? opts.global : true
  }

  params.removeContentLengthHeader = typeof opts.removeContentLengthHeader === 'boolean' ? opts.removeContentLengthHeader : true
  params.detectAlreadyCompressed = typeof opts.detectAlreadyCompressed === 'boolean' ? opts.detectAlreadyCompressed : true
  // The recommended defaults apply whatever the value of `global` is: with
  // `global: false` the compression still runs, just through `reply.compress()`,
  // and falling back to zlib's default quality of 11 there is needlessly slow.
  params.brotliOptions = { ...recommendedDefaultBrotliOptions, ...opts.brotliOptions }
  params.zlibOptions = opts.zlibOptions
  params.onUnsupportedEncoding = opts.onUnsupportedEncoding
  params.inflateIfDeflated = opts.inflateIfDeflated === true
  params.threshold = typeof opts.threshold === 'number' ? opts.threshold : 1024
  params.flushOnIdle = opts.flushOnIdle === true
  params.respectNoTransform = opts.respectNoTransform === true
  // Upper size bound of the synchronous compression path. Unlike `threshold`, which is a
  // lower bound, this one is a ceiling: bigger payloads keep using the stream pipeline.
  // The default scales with the parallelism the host can offer the stream path, see
  // `computeSyncThreshold()`. An explicit value is always used as is, and `0` disables
  // the synchronous path entirely.
  params.syncThreshold = typeof opts.syncThreshold === 'number' ? opts.syncThreshold : defaultSyncThreshold
  params.compressibleTypes = opts.customTypes instanceof RegExp
    ? opts.customTypes.test.bind(opts.customTypes)
    : typeof opts.customTypes === 'function'
      ? opts.customTypes
      : defaultCompressibleTypes.test.bind(defaultCompressibleTypes)
  params.compressStream = {
    br: () => ((opts.zlib || zlib).createBrotliCompress || zlib.createBrotliCompress)(params.brotliOptions),
    gzip: () => ((opts.zlib || zlib).createGzip || zlib.createGzip)(params.zlibOptions),
    deflate: () => ((opts.zlib || zlib).createDeflate || zlib.createDeflate)(params.zlibOptions)
  }
  if (typeof ((opts.zlib || zlib).createZstdCompress || zlib.createZstdCompress) === 'function') {
    params.compressStream.zstd = () => ((opts.zlib || zlib).createZstdCompress || zlib.createZstdCompress)(params.zlibOptions)
  }
  // Synchronous counterparts of `params.compressStream`, used for small buffered payloads.
  // Encodings without a usable synchronous method are left out of the map so that they
  // keep flowing through the stream pipeline.
  params.compressSync = {}
  for (const [encoding, streamMethod, syncMethod, options] of [
    ['br', 'createBrotliCompress', 'brotliCompressSync', params.brotliOptions],
    ['gzip', 'createGzip', 'gzipSync', params.zlibOptions],
    ['deflate', 'createDeflate', 'deflateSync', params.zlibOptions],
    ['zstd', 'createZstdCompress', 'zstdCompressSync', params.zlibOptions]
  ]) {
    const compressSync = resolveSyncCompressor(opts.zlib, streamMethod, syncMethod, options)
    if (compressSync !== undefined) {
      params.compressSync[encoding] = compressSync
    }
  }

  params.uncompressStream = {
    // Currently params.uncompressStream.br() is never called as we do not have any way to autodetect brotli compression in `fastify-compress`
    // Brotli documentation reference: [RFC 7932](https://www.rfc-editor.org/rfc/rfc7932)
    br: /* c8 ignore next */ () => ((opts.zlib || zlib).createBrotliDecompress || zlib.createBrotliDecompress)(params.brotliOptions),
    gzip: () => ((opts.zlib || zlib).createGunzip || zlib.createGunzip)(params.zlibOptions),
    deflate: () => ((opts.zlib || zlib).createInflate || zlib.createInflate)(params.zlibOptions)
  }
  if (typeof ((opts.zlib || zlib).createZstdDecompress || zlib.createZstdDecompress) === 'function') {
    // Currently params.uncompressStream.zstd() is never called as we do not have any way to autodetect zstd compression in `fastify-compress`
    // Zstd documentation reference: [RFC 8878](https://www.rfc-editor.org/rfc/rfc8878)
    params.uncompressStream.zstd = /* c8 ignore next */ () => ((opts.zlib || zlib).createZstdDecompress || zlib.createZstdDecompress)(params.zlibOptions)
  }

  const supportedEncodings = ['br', 'gzip', 'deflate', 'identity']
  if (typeof zlib.createZstdCompress === 'function') {
    supportedEncodings.unshift('zstd')
  }

  params.encodings = Array.isArray(opts.encodings)
    ? supportedEncodings
      .filter(encoding => opts.encodings.includes(encoding))
      .sort((a, b) => opts.encodings.indexOf(a) - opts.encodings.indexOf(b))
    : supportedEncodings

  return params
}

// Resolve the synchronous counterpart of a stream compressor.
// A synchronous method is only picked when it comes from the same `zlib` implementation the
// stream path would have used, so a custom `zlib` exposing just the stream constructor is
// never bypassed: its encoding simply keeps using the stream pipeline.
function resolveSyncCompressor (customZlib, streamMethod, syncMethod, options) {
  let compressSync

  if (customZlib != null && typeof customZlib[syncMethod] === 'function') {
    compressSync = customZlib[syncMethod]
  } else if ((customZlib == null || typeof customZlib[streamMethod] !== 'function') && typeof zlib[syncMethod] === 'function') {
    // `zlib.zstdCompressSync` is only available on Node.js 22.15+/23.8+
    compressSync = zlib[syncMethod]
  } else {
    return undefined
  }

  return (payload) => compressSync(payload, options)
}

// Compress an already buffered payload inline, bypassing the stream pipeline.
// Small payloads are much cheaper to compress this way: no zlib context and no stream
// pipeline are allocated per response, and the source payload is released immediately
// instead of being pinned for as long as the response is in flight.
// Returns `null` when the payload is not eligible and must be streamed instead.
function compressPayloadSync (params, reply, encoding, payload, payloadSize) {
  if (params.syncThreshold <= 0 || payloadSize > params.syncThreshold) return null

  const compressSync = params.compressSync[encoding]
  if (compressSync === undefined) return null

  // Only strings and Buffers are fully buffered and can be compressed in one go.
  // Fastify already turns every other buffered payload type into one of those two
  // before this point, so this is a safety net rather than a reachable path.
  /* c8 ignore next */
  if (typeof payload !== 'string' && !Buffer.isBuffer(payload)) return null

  // Fastify recomputes `content-length` for buffered payloads, so a caller provided value
  // that the plugin has been asked to keep can only be honoured by the stream path
  if (params.removeContentLengthHeader === false && reply.getHeader('content-length') !== undefined) return null

  // A string is never an already compressed payload, see `canBeAlreadyCompressed()`
  if (typeof payload === 'string') return compressSync(Buffer.from(payload))

  // Mirror `zipStream()` and pass already gzip or deflate compressed payloads through as is
  if (params.detectAlreadyCompressed && isCompressed(payload) !== 0) return payload

  return compressSync(payload)
}

function processDecompressParams (opts) {
  /* c8 ignore next 3 */
  if (!opts) {
    return
  }

  const customZlib = opts.zlib || zlib

  const params = {
    global: (typeof opts.globalDecompression === 'boolean')
      ? opts.globalDecompression
      : (typeof opts.global === 'boolean') ? opts.global : true,
    onUnsupportedRequestEncoding: opts.onUnsupportedRequestEncoding,
    onInvalidRequestPayload: opts.onInvalidRequestPayload,
    decompressStream: {
      br: customZlib.createBrotliDecompress || zlib.createBrotliDecompress,
      gzip: customZlib.createGunzip || zlib.createGunzip,
      deflate: customZlib.createInflate || zlib.createInflate
    },
    encodings: [],
    forceEncoding: null
  }
  if (typeof (customZlib.createZstdDecompress || zlib.createZstdDecompress) === 'function') {
    params.decompressStream.zstd = customZlib.createZstdDecompress || zlib.createZstdDecompress
  }

  const supportedEncodings = ['br', 'gzip', 'deflate', 'identity']
  if (typeof zlib.createZstdCompress === 'function') {
    supportedEncodings.unshift('zstd')
  }

  params.encodings = Array.isArray(opts.requestEncodings)
    ? supportedEncodings
      .filter(encoding => opts.requestEncodings.includes(encoding))
      .sort((a, b) => opts.requestEncodings.indexOf(a) - opts.requestEncodings.indexOf(b))
    : supportedEncodings

  if (opts.forceRequestEncoding) {
    params.forceEncoding = opts.forceRequestEncoding

    if (params.encodings.includes(opts.forceRequestEncoding)) {
      params.encodings = [opts.forceRequestEncoding]
    }
  }

  return params
}

function buildRouteCompress (_fastify, params, routeOptions, decorateOnly) {
  // In order to provide a compress method with the same parameter set as the route itself,
  // we decorate the reply at the start of the request
  if (Array.isArray(routeOptions.onRequest)) {
    routeOptions.onRequest.push(onRequest)
  } else if (typeof routeOptions.onRequest === 'function') {
    routeOptions.onRequest = [routeOptions.onRequest, onRequest]
  } else {
    routeOptions.onRequest = [onRequest]
  }

  const compressFn = compress(params)
  function onRequest (_req, reply, next) {
    reply.compress = compressFn
    next()
  }

  if (decorateOnly) {
    return
  }

  if (Array.isArray(routeOptions.onSend)) {
    routeOptions.onSend.push(onSend)
  } else if (typeof routeOptions.onSend === 'function') {
    routeOptions.onSend = [routeOptions.onSend, onSend]
  } else {
    routeOptions.onSend = [onSend]
  }

  function onSend (req, reply, payload, next) {
    if (isFetchResponse(payload)) {
      payload = unwrapFetchResponse(reply, payload)
    }

    if (payload == null) {
      return next(null, payload)
    }

    const responseEncoding = reply.getHeader('Content-Encoding')
    if (responseEncoding && responseEncoding !== 'identity') {
      // response is already compressed
      return next(null, payload)
    }

    // `Cache-Control: no-transform` forbids intermediaries from altering the payload, so
    // when acting as one it is sent as is
    if (params.respectNoTransform && hasNoTransformDirective(reply.getHeader('Cache-Control'))) {
      return next(null, payload)
    }

    let stream
    // negotiate the encoding before the short-circuiting checks below so
    // that `encoding` always reflects the client's `accept-encoding` header
    const encoding = getEncodingHeader(params.encodings, req)
    const compressible =
      // don't compress partial content: Content-Range describes unencoded byte offsets
      (reply.statusCode !== 206) &&
      (reply.getHeader('Content-Range') === undefined) &&
      // don't compress if not one of the indicated compressible types
      shouldCompress(reply.getHeader('Content-Type') || 'application/json', params.compressibleTypes)
    const noCompress =
      !compressible ||
      // don't compress on x-no-compression header
      (req.headers['x-no-compression'] !== undefined) ||
      // don't compress on missing or identity `accept-encoding` header
      (encoding == null || encoding === 'identity')

    // Only the request prevents the compression here. Another one would get this response
    // compressed, so caches must not reuse the uncompressed one for it
    if (noCompress && compressible && !isPayloadBelowThreshold(params, reply, payload)) {
      setVaryHeader(reply)
    }

    if (encoding == null && params.onUnsupportedEncoding != null) {
      const encodingHeader = req.headers['accept-encoding']
      try {
        const errorPayload = params.onUnsupportedEncoding(encodingHeader, reply.request, reply)
        return next(null, errorPayload)
      } catch (err) {
        return next(err)
      }
    }

    if (noCompress) {
      if (params.inflateIfDeflated && isStream(stream = maybeUnzip(payload))) {
        encoding === undefined
          ? reply.removeHeader('Content-Encoding')
          : reply.header('Content-Encoding', 'identity')
        pipeline(stream, payload = unzipStream(params.uncompressStream), onEnd.bind(reply))
      }
      return next(null, payload)
    }

    // Only payloads that already are streams are flushed when idle: buffered ones are
    // written in one go and gain nothing from it
    let flushOnIdle = params.flushOnIdle
    let detectAlreadyCompressed = params.detectAlreadyCompressed
    if (typeof payload.pipe !== 'function') {
      if (isWebReadableStream(payload)) {
        if (isBelowThreshold(params, reply)) {
          return next(null, payload)
        }
        payload = webStreamToNodeReadable(payload)
      } else {
        flushOnIdle = false
        const payloadSize = Buffer.byteLength(payload)
        if (payloadSize < params.threshold) {
          return next()
        }

        let compressedPayload = null
        try {
          compressedPayload = compressPayloadSync(params, reply, encoding, payload, payloadSize)
        } catch (err) {
          return next(err)
        }

        if (compressedPayload !== null) {
          setVaryHeader(reply)
          reply.header('Content-Encoding', encoding)
          // The compressed size is known on this path, so an accurate `content-length` is
          // set instead of dropping the header and falling back to a chunked response
          reply.header('Content-Length', compressedPayload.length)
          return next(null, compressedPayload)
        }

        detectAlreadyCompressed = canBeAlreadyCompressed(params, payload)
        payload = Readable.from(intoAsyncIterator(payload))
      }
    } else if (isBelowThreshold(params, reply)) {
      return next(null, payload)
    }

    setVaryHeader(reply)
    reply.header('Content-Encoding', encoding)
    if (params.removeContentLengthHeader) {
      reply.removeHeader('content-length')
    }

    stream = zipStream(params.compressStream, encoding, flushOnIdle, detectAlreadyCompressed)
    pipeline(payload, stream, onEnd.bind(reply))
    next(null, stream)
  }
}

function buildRouteDecompress (_fastify, params, routeOptions) {
  // Add our decompress handler in the preParsing hook
  if (Array.isArray(routeOptions.preParsing)) {
    routeOptions.preParsing.unshift(preParsing)
  } else if (typeof routeOptions.preParsing === 'function') {
    routeOptions.preParsing = [preParsing, routeOptions.preParsing]
  } else {
    routeOptions.preParsing = [preParsing]
  }

  function preParsing (request, _reply, raw, next) {
    // Get the encoding from the options or from the headers
    let encoding = params.forceEncoding

    if (!encoding) {
      encoding = request.headers['content-encoding']
    }

    // The request is not compressed, nothing to do here
    if (!encoding) {
      return next(null, raw)
    }

    // Check that encoding is supported
    if (!params.encodings.includes(encoding)) {
      let errorPayload

      if (params.onUnsupportedRequestEncoding) {
        try {
          errorPayload = params.onUnsupportedRequestEncoding(encoding, request)
        } catch {
          errorPayload = undefined
        }
      }

      if (!errorPayload) {
        errorPayload = new InvalidRequestEncodingError(encoding)
      }

      return next(errorPayload)
    }

    // No action on identity
    if (encoding === 'identity') {
      return next(null, raw)
    }

    // Prepare decompression - If there is a decompress error, prepare the error for fastify handing
    const decompresser = params.decompressStream[encoding]()
    decompresser.receivedEncodedLength = 0
    decompresser.on('error', onDecompressError.bind(this, request, params, encoding))
    decompresser.pause()

    // Track length of encoded length to handle receivedEncodedLength
    raw.on('data', trackEncodedLength.bind(decompresser))
    raw.on('end', removeEncodedLengthTracking)

    pipeline(raw, decompresser, () => {
      // Cleanup callback - decompression errors are handled by decompresser's error handler
    })
    next(null, decompresser)
  }
}

function compress (params) {
  return function (payload) {
    if (payload == null) {
      this.send(new Error('Internal server error'))
      return
    }

    if (isFetchResponse(payload)) {
      if (payload.body === null) {
        return this.send(payload)
      }

      payload = unwrapFetchResponse(this, payload)
    }

    // `Cache-Control: no-transform` forbids intermediaries from altering the payload, so
    // when acting as one it is sent as is
    if (params.respectNoTransform && hasNoTransformDirective(this.getHeader('Cache-Control'))) {
      return this.send(payload)
    }

    let stream
    // negotiate the encoding before the short-circuiting checks below so
    // that `encoding` always reflects the client's `accept-encoding` header
    const encoding = getEncodingHeader(params.encodings, this.request)
    // don't compress if not one of the indicated compressible types
    const compressible = shouldCompress(this.getHeader('Content-Type') || 'application/json', params.compressibleTypes)
    const noCompress =
      !compressible ||
      // don't compress on x-no-compression header
      (this.request.headers['x-no-compression'] !== undefined) ||
      // don't compress on missing or identity `accept-encoding` header
      (encoding == null || encoding === 'identity')

    // Only the request prevents the compression here. Another one would get this response
    // compressed, so caches must not reuse the uncompressed one for it
    if (noCompress && compressible && !isPayloadBelowThreshold(params, this, payload)) {
      setVaryHeader(this)
    }

    if (encoding == null && params.onUnsupportedEncoding != null) {
      const encodingHeader = this.request.headers['accept-encoding']

      let errorPayload
      try {
        errorPayload = params.onUnsupportedEncoding(encodingHeader, this.request, this)
      } catch (ex) {
        errorPayload = ex
      }
      return this.send(errorPayload)
    }

    if (noCompress) {
      if (params.inflateIfDeflated && isStream(stream = maybeUnzip(payload, this.serialize.bind(this)))) {
        encoding === undefined
          ? this.removeHeader('Content-Encoding')
          : this.header('Content-Encoding', 'identity')
        pipeline(stream, payload = unzipStream(params.uncompressStream), onEnd.bind(this))
      }
      return this.send(payload)
    }

    // Only payloads that already are streams are flushed when idle: buffered ones are
    // written in one go and gain nothing from it
    let flushOnIdle = params.flushOnIdle
    let detectAlreadyCompressed = params.detectAlreadyCompressed
    if (typeof payload.pipe !== 'function') {
      if (isWebReadableStream(payload)) {
        payload = webStreamToNodeReadable(payload)
      } else if (!Buffer.isBuffer(payload) && typeof payload !== 'string') {
        payload = this.serialize(payload)
      }
    }

    if (typeof payload.pipe === 'function') {
      if (isBelowThreshold(params, this)) {
        return this.send(payload)
      }
    } else {
      flushOnIdle = false
      const payloadSize = Buffer.byteLength(payload)
      if (payloadSize < params.threshold) {
        return this.send(payload)
      }

      let compressedPayload = null
      try {
        compressedPayload = compressPayloadSync(params, this, encoding, payload, payloadSize)
      } catch (err) {
        return this.send(err)
      }

      if (compressedPayload !== null) {
        setVaryHeader(this)
        this.header('Content-Encoding', encoding)
        // The compressed size is known on this path, so an accurate `content-length` is
        // set instead of dropping the header and falling back to a chunked response
        this.header('Content-Length', compressedPayload.length)
        return this.send(compressedPayload)
      }

      detectAlreadyCompressed = canBeAlreadyCompressed(params, payload)
      payload = Readable.from(intoAsyncIterator(payload))
    }

    setVaryHeader(this)
    this.header('Content-Encoding', encoding)
    if (params.removeContentLengthHeader) {
      this.removeHeader('content-length')
    }

    stream = zipStream(params.compressStream, encoding, flushOnIdle, detectAlreadyCompressed)
    pipeline(payload, stream, onEnd.bind(this))
    return this.send(stream)
  }
}

// The size of a stream payload is unknown, unless the reply declares it upfront with a
// `content-length` header, as proxied responses usually do. That size is then checked
// against `threshold`, like the one of buffered payloads.
function isBelowThreshold (params, reply) {
  return Number(reply.getHeader('content-length')) < params.threshold
}

// Like the checks made when compressing, without reading streams or serializing objects:
// their size is unknown, unless the reply declares it.
function isPayloadBelowThreshold (params, reply, payload) {
  return typeof payload === 'string' || ArrayBuffer.isView(payload)
    ? Buffer.byteLength(payload) < params.threshold
    : isBelowThreshold(params, reply)
}

function setVaryHeader (reply) {
  const current = reply.getHeader('vary')

  if (current === undefined) {
    reply.header('vary', 'accept-encoding')
    return
  }

  const value = Array.isArray(current) ? current.join(', ') : String(current)

  // Walk the comma-separated tokens without splitting the string.
  const headerLength = value.length
  let start = 0
  for (let i = 0; i <= headerLength; i++) {
    if (i === headerLength || value[i] === ',') {
      const token = value.slice(start, i).trim().toLowerCase()
      // A `Vary: *` already covers every request header.
      if (token === 'accept-encoding' || token === '*') {
        return
      }
      start = i + 1
    }
  }

  reply.header('vary', value + ', accept-encoding')
}

function onEnd (err) {
  // Client disconnection during streaming is expected and handled by Fastify.
  // Do not log "premature close" errors at error level since they are not
  // actual errors - they occur when clients disconnect mid-response.
  // Node's native stream.pipeline emits ERR_STREAM_PREMATURE_CLOSE with the
  // message 'Premature close', while the legacy pump/end-of-stream packages
  // emit 'premature close' without a code, so both variants are checked.
  // See: https://github.com/fastify/fastify-compress/issues/382
  // See: https://github.com/fastify/fastify-compress/issues/410
  if (err && err.code !== 'ERR_STREAM_PREMATURE_CLOSE' && err.message !== 'premature close') {
    this.log.error(err)
  }
}

function trackEncodedLength (chunk) {
  this.receivedEncodedLength += chunk.length
}

function removeEncodedLengthTracking () {
  this.removeListener('data', trackEncodedLength)
  this.removeListener('end', removeEncodedLengthTracking)
}

function onDecompressError (request, params, encoding, error) {
  this.log.debug(`compress: invalid request payload - ${error}`)

  let errorPayload

  if (params.onInvalidRequestPayload) {
    try {
      errorPayload = params.onInvalidRequestPayload(encoding, request, error)
    } catch {
      errorPayload = undefined
    }
  }

  if (!errorPayload) {
    errorPayload = new InvalidRequestCompressedPayloadError()
  }

  error.decompressError = error
  Object.assign(error, errorPayload)
}

const gzipAlias = /\*|x-gzip/gu

function getEncodingHeader (encodings, request) {
  let header = request.headers['accept-encoding']
  if (header != null) {
    header = header.toLowerCase()
      // consider the no-preference token as gzip for downstream compat
      // and x-gzip as an alias of gzip
      // ref.: [HTTP/1.1 RFC 7230 section 4.2.3](https://datatracker.ietf.org/doc/html/rfc7230#section-4.2.3)
      .replace(gzipAlias, 'gzip')
    return encodingNegotiator.negotiate(header, encodings)
  } else {
    return undefined
  }
}

function shouldCompress (type, compressibleTypes) {
  if (Array.isArray(type)) {
    type = type[0]
  }
  if (typeof type !== 'string') {
    return false
  }
  if (compressibleTypes(type)) return true
  const data = mimedb[type.split(';', 1)[0].trim().toLowerCase()]
  if (data === undefined) return false
  return data.compressible === true
}

// The signatures `isCompressed()` looks for are two or three bytes wide, so text can match
// them by accident: a payload starting with `80` or `x^` reads as deflate. A string is text,
// and compressed bytes do not survive being turned into one, so strings are always compressed.
function canBeAlreadyCompressed (params, payload) {
  return params.detectAlreadyCompressed && typeof payload !== 'string'
}

function isCompressed (data) {
  if (isGzip(data)) return 1
  if (isDeflate(data)) return 2
  return 0
}

function maybeUnzip (payload, serialize) {
  if (isStream(payload)) return payload

  let buf = payload; let result = payload

  if (ArrayBuffer.isView(payload)) {
    // Cast non-Buffer DataViews into a Buffer
    buf = result = Buffer.from(
      payload.buffer,
      payload.byteOffset,
      payload.byteLength
    )
  } else if (serialize && typeof payload !== 'string') {
    buf = result = serialize(payload)
  }

  // handle case where serialize doesn't return a string or Buffer
  if (!Buffer.isBuffer(buf)) return result
  if (isCompressed(buf) === 0) return result
  return Readable.from(intoAsyncIterator(result))
}

function zipStream (deflate, encoding, flushOnIdle, detectAlreadyCompressed) {
  return createPeekTransform(function (data) {
    if (detectAlreadyCompressed) {
      switch (isCompressed(data)) {
        case 1: return new PassThrough()
        case 2: return new PassThrough()
      }
    }
    return deflate[encoding]()
  }, 10, flushOnIdle ? idleFlushKinds[encoding] : undefined)
}

function unzipStream (inflate, maxRecursion) {
  if (!(maxRecursion >= 0)) maxRecursion = 3
  return createPeekTransform(function (data) {
    // This path is never taken, when `maxRecursion` < 0 it is automatically set back to 3
    /* c8 ignore next */
    if (maxRecursion < 0) throw new Error('Maximum recursion reached')
    switch (isCompressed(data)) {
      case 1: return compose(inflate.gzip(), unzipStream(inflate, maxRecursion - 1))
      case 2: return compose(inflate.deflate(), unzipStream(inflate, maxRecursion - 1))
    }
    return new PassThrough()
  })
}

function createError (code, message, statusCode) {
  code = code.toUpperCase()

  function FastifyCompressError (a) {
    Error.captureStackTrace(this, FastifyCompressError)
    this.name = 'FastifyCompressError'
    this.code = code

    if (a) {
      this.message = format(message, a)
    } else {
      this.message = message
    }

    this.statusCode = statusCode
  }

  FastifyCompressError.prototype[Symbol.toStringTag] = 'Error'

  /* c8 ignore next 3 */
  FastifyCompressError.prototype.toString = function () {
    return `${this.name} [${this.code}]: ${this.message}`
  }

  inherits(FastifyCompressError, Error)

  return FastifyCompressError
}

module.exports = fp(fastifyCompress, {
  fastify: '6.x',
  name: '@fastify/compress'
})
module.exports.default = fastifyCompress
module.exports.fastifyCompress = fastifyCompress
