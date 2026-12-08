/*
 * @vindo/react
 * Copyright(c) 2025 Ruel Mindo
 * MIT Licensed
 */

'use strict'


import React from 'react'
import ReactDom from 'react-dom/client'

import util from '@vindo/react/util'
import event from '@vindo/react/event'
import router from '@vindo/react/router'
import patcher from '@vindo/react/patcher'
import storage from '@vindo/react/storage'


/**
 * Cache component for later use
 */
const cache = new Map()

/**
 * Global context
 */
const context = storage.createContext({event})
const persistentStorage = storage.persistent(context)


/**
 * Component Holder
 */
export function View(props) {
  return util.create(View, props)
}


/**
 * Use store
 * @param {object} initialState
 */
export function useStore(initialState = {}) {
  return storage.getStore(initialState, context)
}


/**
 * Use state
 * @param {object} initialState
 */
export function useState(initialState = {}) {
  return storage.getState(initialState, context)
}


/**
 * Create a meta for the current page if there's no meta provided
 * @param {string} path
 * @param {string} meta
 */
function metadata(path, meta) {
  const _path = path.split(/\//)
  if(meta) {
    return meta
  }
  return {path, base: _path[1], title: document.title}
}


/**
 * Render react dom to root
 * @param {object} document 
 * @param {object} chunk 
 */
export function render({head, body}, chunk) {
  const headRoot = ReactDom.createRoot(head)
  const bodyRoot = ReactDom.createRoot(body)

  /**
   * Update when back/forward button of the browser is pressed
   */
  window.onpopstate = function onpopstate() {
    router.route(location.href)
  }
  /**
   * Load page and hydrate
   */
  window.onload = function onload() {
    /**
     * Persistent data from history state and local storage
     */
    context.add(window.history.state)
    context.add(persistentStorage.data())

    window.render({utilize: body.dataset.utilize})
  }


  /**
   * Render content
   */
  window.render = function render(data) {
    data.meta = metadata(location.pathname, data.meta)

    /**
     * Transform back to react object tree
     */
    switch(data.utilize) {
      case 'server':
        data.children = transform(data.meta, data.children, chunk.components)
        break
      case 'browser':
        data.children = transform(data.meta, body.children, chunk.components)
        break
    }
    /**
     * Only hydrate the head on route request
     */
    if(window.requestType == 'route') {
      headRoot.render(chunk.components.head(data.meta))
    }
    /**
     * Hydrate body
     */
    bodyRoot.render(chunk.components.body(data))
  }
}


/**
 * Transform to nested component tree object
 * @param {object} meta 
 * @param {object} data 
 * @param {object} components
 */
function transform(meta, data, components) {

  /**
   * Handles update on component
   */
  if(util.isArr(data)) {
    const node = cache.get(meta.path)
    if(!node) {
      return
    }
    
    return View({
      path: meta.path,
      component: patcher.patch(node, data, components)
    })
  }
  
  /**
   * Handles plain HTML string
   */
  if(util.isStr(data)) {
    const node = document.createElement('template')
    node.innerHTML = data
    return toCompnent(meta, node.content.children, components)
  }
  
  /**
   * Handles HTML DOM tree
   */
  if(util.isDom(data)) {
    const node = Array.from(data).find(v => v.tagName == 'MAIN')
    if(node) {
      return toCompnent(meta, node.children, components)
    }
  }
}


/**
 * Prepare for render
 * @param {object} meta 
 * @param {object} node 
 * @param {object} components
 */
function toCompnent(meta, node, components) {
  const component = patcher.toReactObject(node, components)
  
  if(component.length) {
    cache.set(meta.path, component[0])
  }
  return View({path: meta.path, component: component[0]})
}


/**
 * Context provider
 * @param {object} props
 */
export function Provider({children}) {
  return util.create(React.Fragment, {children})
}


/**
 * Find current route
 * @param {object} props
 */
export function Content({meta, children, onChange, ...props}) {
  /**
   * Render content
   */
  return util.create('main', props, React.Children.map(children, ({props}) => {
    if(!props.path) {
      throw new ReferenceError(`Property 'path' is required for View component.`)
    }

    if(props.path == meta.path) {
      if(onChange) {
        onChange(props)
      }
      if(util.isFunc(props.component)) {
        return util.create(props.component, context.data)
      }
      return props.component
    }
  }))
}


/**
 * Link
 * @param {object} props
 */
export function Link({path, data, text, skip = false, disabled, children, ...props}) {
  if(!path) {
    throw new ReferenceError(`No path property found or no value provided on property path.`)
  }

  function onClick(e) {
    e.preventDefault()

    if(!disabled) {
      if(skip) {
        Link.skip(path, data)
      }
      else {
        Link.navigate(path, data)
      }
    }
  }
  return util.create('a', {...props, href: path, onClick}, text ?? children)
}

/**
 * Navigate back to previous page
 * @param {number} step
 */
Link.back = function back(step = -1) {
  window.history.go(step)
}

/**
 * Redirect to other page
 * @param {string} href
 */
Link.reload = function reload() {
  window.location.reload()
}

/**
 * Push data to history state
 * @param {string} href
 * @param {object} data
 */
Link.push = function push(href, data = {}) {
  window.history.pushState(data, null, href)
}

/**
 * Redirect to other page
 * @param {string} href
 */
Link.redirect = function redirect(href) {
  window.location.href = href
}

/**
 * Skip to new location without reloading the backend
 * @param {string} path 
 * @param {string} data
 */
Link.skip = function skip(path, data = {}) {
  Link.push(path, data)

  context.add(data)
  context.add({
    meta: metadata(path)
  })
  window.render({meta: context.meta})
}

/**
 * Navigate without reloading the page
 * @param {string} path 
 * @param {string} data
 */
Link.navigate = function navigate(path, data = {}) {
  context.add(data)
  Link.push(path, data)
  router.route(path, data)
}