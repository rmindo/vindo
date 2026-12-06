/*
 * @vindo/react
 * Copyright(c) 2026 Ruel Mindo
 * MIT Licensed
 */

'use strict'


import util from '@vindo/react/util'
import runtime from 'react/jsx-runtime'



const VOID_ELEMENTS = [
  'BR',
  'HR',
  'COL',
  'IMG',
  'WBR',
  'LINK',
  'META',
  'AREA',
  'PARAM',
  'INPUT',
  'EMBED',
  'TRACK',
  'SOURCE',
]


/**
 * Default
 */
export default {
  patch,
  toReactObject
}


/**
 * Reduce object to necessary props
 * @param {array|object} type 
 * @param {array|object} children 
 */
export function patch(component, changes, dependencies) {
  const voidElements = VOID_ELEMENTS.map(v => v.toLowerCase())

  /**
   * Start patching
   */
  function traverse(node, keys = [0]) {
    const props = util.copy(node.props)

    const current = changes.find(({path}) => {
      var indexes = path.split('.')
      if(indexes.length) {
        return indexes.length == keys.length && indexes.every((v, i) => v == keys[i])
      }
    })

    /**
     * Recursively patch the children down to the last element
     */
    if(!voidElements.includes(node.type)) {
      props.children = patchChildren(props.children, keys)
    }

    if(current) {
      /**
       * Add component
       */
      if(dependencies[current.name]) {
        const key = node.props.children.length
        if(!props.children[key]) {
          props.children[key] = util.create(dependencies[current.name], {key})
        }
        return util.clone(node, props)
      }
      /**
       * Update props and type
       */
      if(util.isObj(current.data)) {
        var type = node.type
        if(current.type) {
          type = current.type
        }
        return util.create(type, {...node.props, key: node.key, ...current.data})
      }
      /**
       * Update text children at once
       */
      if(util.isArr(current.data)) {
        return util.create(node.type, {...node.props, key: node.key, children: current.data})
      }
      /**
       * Update text
       */
      return current.data
    }
    

    if(!util.isValid(node)) {
      return node
    }
    return util.clone(node, props)
  }
  
  /**
   * Patch children recursively
   */
  function patchChildren(children = [], path) {
    const nodes = []

    if(!children) {
      return nodes
    }
    children = children.filter(v => v !== ' ')
    for(var i in children) {
      if(children[i]) {
        nodes.push(traverse(children[i], [...path, i]))
      }
    }
    return nodes
  }
  
  return traverse(component)
}


/**
 * Transform back to react object
 * @param {object} children 
 * @param {object} components 
 */
export function toReactObject(children, components) {
  
  return Array.from(children, (child, key) => {
    if(child.data) {
      return child.data
    }
    /**
     * Exclude preloaded images in the DOM
     */
    if(child.tagName == 'LINK') {
      return
    }
    /**
     * Convert HTML attributes to React properties
     */
    const props = Object.fromEntries(
      Array.from(child.attributes, attr => {
        return [attr.name, attr.value]
      })
    )
    /**
     * Set default value on input fields
     */
    switch(child.tagName) {
      case 'INPUT':
      case 'SELECT':
        if(child.value) {
          props.defaultValue = child.value
        }
        break
      case 'TEXTAREA':
        if(child.children) {
          if(child.value) {
            props.defaultValue = child.value
          }
          VOID_ELEMENTS.push('TEXTAREA')
        }
    }

    if(props.class) {
      props.className = props.class
    }
    delete props.class
    delete props.value
    delete props.selected

    /**
     * Recreate component
     */
    if(components[child.dataset.name]) {
      return runtime.jsx(components[child.dataset.name], util.parse(props['data-props']), key)
    }

    /**
     * Recursive nodes
     */
    const length = child.childNodes.length
    if(child.childNodes) {
      if(!VOID_ELEMENTS.includes(child.tagName)) {
        if(length == 0) {
          props.children = child.textContent
        }
        else {
          props.children = toReactObject(child.childNodes, components)
        }
      }
    }

    /**
     * Convert HTML style attributes to react style format
     */
    if(props.style) {
      const style = props.style.split(';').map(item => {
        const str = item.split(':')
        
        return [
          util.toCamelCase(str[0].trim()),
          str[1]?.trim()
        ]
      })
      props.style = Object.fromEntries(style.filter(([_, value]) => value !== undefined))
    }

    /**
     * Convert node to jsx
     */
    return runtime[(length > 1) ? 'jsxs' : 'jsx'](child.localName, props, key)
  })
}