/*
 * @vindo/react
 * Copyright(c) 2026 Ruel Mindo
 * MIT Licensed
 */

'use strict'


import React from 'react'


export const clone = React.cloneElement
export const create = React.createElement
export const isValid = React.isValidElement


/**
 * Default
 */
export default {
  copy,
  clone,
  parse,
  merge,
  isObj,
  isArr,
  isNum,
  isDom,
  isStr,
  isFunc,
  toHash,
  create,
  isValid,
  toArray,
  stringify,
  toCamelCase,
  to16CharHash,
}


/**
 * Create a shallow copy of the object
 * @param {object} obj
 */
export function copy(obj) {
  if(!obj) {
    return {}
  }
  return {...obj}
}
export function parse(val = []) {
  try {
    return JSON.parse(val)
  } catch(e) {
    return {}
  }
}
export function stringify(val = {}) {
  return JSON.stringify(val)
}
export function isDom(val) {
  return val instanceof HTMLCollection
}
export function merge(origin, ...obj) {
  return Object.assign({}, Object.assign(origin, ...obj))
}
export function isArr(arg) {
  return Array.isArray(arg) && arg.constructor === Array
}
export function isNum(val) {
  return val && typeof val === 'number' && {}.toString.call(val) === '[object Number]'
}
export function isStr(val) {
  return val && typeof val === 'string' && {}.toString.call(val) === '[object String]'
}
export function isObj(val) {
  return val && typeof val === 'object' && val.constructor === Object && Object.prototype === Object.getPrototypeOf(val)
}
export function isFunc(val) {
  return val && typeof val === 'function' && {}.toString.call(val) === '[object Function]' || val && val.constructor.name === 'AsyncFunction'
}


/**
 * Convert object to hash
 * @param {object} obj 
 */
export function toHash(obj) {
  return to16CharHash(JSON.stringify(obj))
}


/**
 * Normalize children as array
 * @param {object} children
 */
export function toArray(children) {
  return React.Children.toArray(children)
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