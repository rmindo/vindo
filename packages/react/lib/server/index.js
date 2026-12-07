/*
 * @vindo/react
 * Copyright(c) 2025 Ruel Mindo
 * MIT Licensed
 */

'use strict'


const fs = require('fs')
const path = require('path')
const React = require('react')
const util = require('@vindo/react/util')
const reducer = require('@vindo/react/reducer')
const ReactServer = require('react-dom/server')

/**
 * Shorthand
 */
const toString = ReactServer.renderToString


/**
 * Create event ID
 * @param {string} prefix 
 * @param {string} string 
 */
function make(prefix, string) {
  return encode(prefix.concat(string)).replace(/=/g, '')
}

/**
 * Encode string to base64
 * @param {string} string
 */
function encode(string) {
  return Buffer.from(string).toString('base64')
}

/**
 * Decode base64 string
 * @param {string} string
 */
function decode(string) {
  const data = Buffer.from(string, 'base64').toString('utf8')
  try {
    return JSON.parse(data)
  }
  catch(e) {
    return data
  }
}

/**
 * Resolve working directory
 */
function resolve(...sub) {
  return path.resolve(require.main.path, ...sub)
}

/**
 * Set DOCTYPE
 * @param {object} html 
 */
function html(obj) {
  const str = toString(obj)
  /**
   * Capture unchanged charSet attribute
   */
  const charset = /(charSet)=("utf-8")/
  /**
   * renderToString() failed to convert JSX charSet attribute to lower case.
   * 
   * We'll convert the charset to lowe case manually to avoid W3C validation errors and
   * potential parsing issues for strict crawlers, impacting SEO.
   */
  return {
    html: '<!DOCTYPE html>'.concat(
      str.replace(charset, (_, g1, g2) => g1.toLowerCase().concat(`=${g2}`))
    )
  }
}


/**
 * Add a bundle script to head
 * @param children
 * @param data
 * @param bundle
 */
function head(children, data, bundle) {
  if(!util.isArr(children)) {
    children = [children]
  }

  /**
   * Show script only on development
   */
  if(process.env.NODE_ENV == 'development') {
    children = children.concat(
      util.create('script', {key: 0, src: process.env.DEV_SERVER}
    ))
  }


  /**
   * Inject bundle script by default. It can be disabled using meta.bundle = false
   */
  if(data.meta.bundle && bundle.file) {
    children = children.concat(
      util.create('script', {key: 1, type: 'module', src: bundle.file})
    )
  }

  return children
}


/**
 * Set meta data to the first level children of the body
 * @param {array} children 
 * @param {object} args
 */
function body(children, data) {
  const meta = data.meta
  /**
   * Add meta data
   */
  return children.map((child, key) => {
    if(child) {
      if(!util.isFunc(child.type)) {
        return child
      }
      
      if(child.type.name === 'Content') {
        var children = child.props.children

        if(data.component) {
          children = children.filter(v => v.props.path !== meta.path)
          children = children.concat(
            util.create(React.Fragment, {
              key: null,
              path: meta.path,
              component: reducer.reduce(data.component, meta)
            })
          )
        }
        return util.clone(child, {key, meta}, children)
      }

      return util.clone(child, {key, meta})
    }
  })
}


/**
 * Get main component from react directory (src/react/index)
 * @param {string} entrypoint
 * @param {object} data
 */
function getRoot(entrypoint, data) {
  /**
   * Resolve if the endpoint is from a package
   */
  var file = resolve('node_modules', entrypoint)
  
  if(!fs.existsSync(file)) {
    file = resolve(entrypoint)
  }

  if(!fs.existsSync(file)) {
    throw Error(`No entrypoint found at '${file}'`)
  }

  return require(file).default(data)
}


/**
 * Use bundle on specific basename if has one
 */
function getBundle(req, vindo) {
  if(!vindo.bundles) {
    throw new ReferenceError('No bundles found in vindo config.')
  }

  const bundles = {}
  for(var pkg in vindo.bundles) {
    const entry = [pkg].concat('src', 'react')

    const [hash, name] = decode(vindo.bundles[pkg])
    bundles[name] = {
      hash,
      entry,
      file: `/${name}-${hash}.js`,
      pages: entry.concat('pages')
    }
  }
  /**
   * Get specific bundle using base path
   */
  const bundle = bundles[req.base]
  if(bundle) {
    return bundle
  }
  /**
   * Use main entry point if bundle not exists
   */
  if(bundles.main) {
    bundles.main.entry = 'react'
    bundles.main.pages = 'react/pages'
    return bundles.main
  }
}


/**
 * React DOM
 * @param {object} data 
 */
function getReactDOM(bundle, data) {
  if(!data) {
    return
  }
  const root = getRoot(bundle.entry, data.meta)
  

  function children(child, key) {
    const props = util.copy(child.props)
    /**
     * Add script and bundle to the head component
     */
    if(child.type == 'head') {
      return util.clone(child, {
        key,
        children: head(props.children, data, bundle)
      })
    }
    /**
     * Add props to each children of the body component
     */
    if(child.type == 'body') {
      if(data.component) {
        props['data-source'] = data.source
      }
      return util.clone(child, {
        key,
        ...props,
        children: body(props.children, data),
      })
    }
  }

  return html(
    util.clone(root, {
      lang: 'en',
      children: root.props.children.map(children)
    })
  )
}


/**
 * State response
 * 
 * @param {object} request
 * @param {object} meta
 */
function getState(request, meta) {
  const state = {
    data: {},
    type: 'initial',
    path: request.pathname,
  }

  const path = request.get('x-request-path')
  const type = request.get('x-request-type')

  if(type) state.type = type
  if(path) state.path = path

  switch(request.method) {
    case 'GET':
      util.merge(state.data, request.query)
      break
    case 'POST':
      util.merge(state.data, request.body)
      break
  }
  state.eventId = make(request.method, request.pathname.slice(1))

  /**
   * Initial state
   */
  meta.initial = function initial(data) {
    meta.create(
      util.merge(data, state.data)
    )
  }

  console.log(state)
  return state
}


/**
 * Middleware
 */
exports.server = function server(conf = {}) {
  const cache = new Map()

  return async function(request, response, next, {meta, vindo, events}) {
    /**
     * Exclude path with extensions
     */
    if(request.extension) {
      return next()
    }

    const state = getState(request, meta)
    const bundle = getBundle(request, vindo)


    /**
     * Emit state change (POST request)
     */
    meta.create(state.data)
    meta.create({
      bundle: true,
      base: request.base,
      path: request.pathname
    })

    /**
     * Clear cache before setting new
     */
    function save(data) {
      cache.clear()
      if(data) {
        cache.set(state.path, data)
      }
    }

    /**
     * Create fetch event
     */
    function fetchEvent(method, args) {
      if(util.isStr(args[0])) {
        events.on(make(method, args[0]), args[1])
      }
      
      if(util.isFunc(args[0])) {
        const eventId = make(method, meta.path.slice(1))
        if(!events.has(eventId)) {
          events.on(eventId, args[0])
        }
      }
    }

    /**
     * Send data to client
     */
    async function dispatch(type, data = null) {
      switch(type) {
        /**
         * Initial render
         */
        case 'initial':
          if(data) {
            save(data.component)
            /**
             * Reduce components if js bundle is enabled before sending to client
             */
            return getReactDOM(bundle, data)
          }
          break
        /**
         * Handle fetch HTTP request
         */
        case 'fetch':
          cache.clear()
          
          if(!events.has(state.eventId)) {
            throw new Error(`No ${request.method} response initiated for ${request.pathname}.`)
          }
          return response.json(await events.emit(state.eventId, state.data))
        /**
         * Handles changing page
         */
        case 'route':
          if(data) {
            save(data.component)
            /**
             * Handles routes, components are reduced before sending to the client and hydrate
             */
            return response.json({
              source: 'server',
              children: toString(reducer.reduce(data.component, meta))
            })
          }
          break
        /**
         * Handles page content update
         */
        case 'update':
          if(data) {
            const cached = cache.get(state.path)
            /**
             * Get the changes of old component and new component
             */
            if(cached) {
              return response.json({
                source: 'server',
                children: reducer.getDiff(cached, data.component)
              })
            }
            /**
             * Handles mixed content (components from backend and frontend rendered conditionally),
             * if no changes (in this case no old content cached to compare with the new) then send a reduced elements as string
             */
            else {
              save(data.component)

              return response.json({
                source: 'server',
                children: toString(reducer.reduce(data.component, meta))
              }) 
            }
          }
          break
      }
      next({state: state.data, wildcardIndex: conf.wildcardIndex})
    }

    /**
     * Response for 'fetch' event from client
     */
    response.get = function get() {
      fetchEvent('GET', arguments)
    }
    /**
     * Response for 'fetch' event from client
     */
    response.post = function post() {
      fetchEvent('POST', arguments)
    }

    /**
     * Render component
     */
    events.on('__render', function(component) {
      return dispatch(state.type, {component, meta, source: 'browser'})
    })

    await dispatch(state.type)
  }
}