/*
 * @vindo/react
 * Copyright(c) 2026 Ruel Mindo
 * MIT Licensed
 */

'use strict'


import React from 'react'
import runtime from 'react/jsx-runtime'


const assign = Object.assign
const isArray = Array.isArray
const clone = React.cloneElement
const create = React.createElement


const INPUT_FIELDS = ['INPUT','OPTION','TEXTAREA']


/**
 * Default
 */
export default {
  copy,
  merge,
  isObj,
  isArr,
  isNum,
  isStr,
  isFunc,
  toHash,
  reduce,
  toCamelCase,
  to16CharHash,
  transformHTMLToJSX
}


/**
 * Create a shallow copy of the object
 * @param {object} obj
 */
export function copy(obj) {
  if(!isObj(obj)) {
    throw new TypeError('The expected argument must be an object.')
  }
  return {...obj}
}

export function merge(origin, ...obj) {
  return assign({}, assign(origin, ...obj))
}
export function isArr(arg) {
  return isArray(arg) && arg.constructor === Array
}
export function isNum(val) {
  return val && typeof val === 'number' && {}.toString.call(val) === '[object Number]'
}
export function isStr(val) {
  return val && typeof val === 'string' && {}.toString.call(val) === '[object String]'
}
export function isFunc(val) {
  return val && typeof val === 'function' && {}.toString.call(val) === '[object Function]'
}
export function isObj(val) {
  return val && typeof val === 'object' && val.constructor === Object && Object.prototype === Object.getPrototypeOf(val)
}


/**
 * Convert object to hash
 * @param {object} obj 
 */
export function toHash(obj) {
  return to16CharHash(JSON.stringify(obj))
}


/**
 * To camel case
 * @param {string} str 
 */
export function toCamelCase(str) {
  return str.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())
}


/**
 * Create 16 character hash
 * @param {string} str
 */
export function to16CharHash(str) {
  var h1 = 0xdeadbeef
  var h2 = 0x41c6ce57

  for(var i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }

  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)

  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0')
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0')

  return hex1 + hex2
}


/**
 * Reduce object to necessary props
 * @param {array|object} type 
 * @param {array|object} children 
 */
export function reduce(type, children) {
  if(!children) {
    return
  }
  if(!isArr(children)) {
    children = [children]
  }

  return children.map((child, key) => {
    if(isFunc(child.type)) {
      if(/^default_1/.test(child.type.name)) {
        throw new ReferenceError(`Component function must be named exactly the same as the id of the top-level element.`)
      }
      switch(type) {
        case 'route':
        case 'update':
          return create('i', {key, 'data-name': child.type.name})
        case 'initial':
          return create((props) => {
            return clone(child.type(props), {'data-name': child.type.name})
          }, {key})
      }
    }

    if(child.props?.children) {
      return clone(child, {key, ...child.props}, reduce(type, child.props.children))
    }
    return child
  })
}


/**
 * Transform back to react jsx object
 * @param {object} children 
 * @param {object} components 
 */
export function transformHTMLToJSX(children, components) {
  
  return Array.from(children, (child, key) => {
    if(child.data) {
      return child.data
    }

    /**
     * Convert HTML attributes to React properties
     */
    const properties = Object.fromEntries(
      Array.from(child.attributes, attr => {
        return [attr.name, attr.value]
      })
    )

    /**
     * Set default value on input fields
     */
    switch(child.tagName) {
      case 'INPUT':
      case 'TEXTAREA':
        if(child.value) {
          properties.defaultValue = child.value
        }
    }

    /**
     * Exclude it from jsx
     */
    INPUT_FIELDS.forEach((item) => {
      switch(item) {
        case 'OPTION':
          delete properties.selected
          break
        default:
          delete properties.value
      }
    })

    /**
     * Recreate component
     */
    if(components[child.dataset.name]) {
      return runtime.jsx(components[child.dataset.name], properties, key)
    }

    /**
     * Recursive node
     */
    const length = child.childNodes.length
    if(child.childNodes) {
      if(!INPUT_FIELDS.includes(child.tagName)) {
        if(length == 0) {
          properties.children = child.textContent
        }
        else {
          properties.children = transformHTMLToJSX(child.childNodes, components)
        }
      }
    }

    /**
     * Convert HTML style attributes to jsx style format
     */
    if(properties.style) {
      const style = properties.style.split(';').map(item => {
        const str = item.split(':')
        
        return [
          toCamelCase(str[0].trim()),
          str[1]?.trim()
        ]
      })
      properties.style = Object.fromEntries(style.filter(([_, value]) => value !== undefined))
    }

    /**
     * Convert node to jsx
     */
    return runtime[(length > 1) ? 'jsxs' : 'jsx'](child.localName, properties, key)
  })
}