/*
 * @vindo/react
 * Copyright(c) 2025 Ruel Mindo
 * MIT Licensed
 */

'use strict'


import {merge, isObj, isArr} from '@vindo/react/util'


const REQUEST_TYPES = [
  'patch',
  'fetch',
  'route',
  'update',
  'generic',
]


/**
 * GET request
 * @param {object} data 
 */
export function get(data = {}, option = {}) {
  if(!data.path) {
    data.path = new URL(location.href)
  }

  if(data.length) {
    data = genericArgs(data)
  }
  if(data.data) {
    data = setQueries(data)
  }

  return request({type: 'fetch', ...data, ...option, method: 'GET'})
}


/**
 * POST request
 * @param {object} data 
 */
export function post(data = {}, option = {}) {
  if(!data.path) {
    data.path = new URL(location.href)
  }

  if(data.length) {
    data = genericArgs(data)
  }
  if(data.data) {
    data = setPayload(data)
  }
  return request({type: 'fetch', ...data, ...option, method: 'POST'})
}


/**
 * Pipe data and set to state automatically
 * @param {function} setter
 */
export function pipe(setter) {
  var next = false
  var pending = false
  var request = null

  const target = {
    get,
    post,
    pipe(callback) {
      next = true
      if(request) {
        request.then((data) => setter(callback(data)))
      }
      return target
    },
    then(callback) {
      next = true
      if(request) {
        request.then(callback)
      }
      return target
    },
    catch(callback) {
      next = true
      if(request) {
        request.catch(callback)
      }
    }
  }

  return new Proxy(target, {
    get(target, key) {
      if(!target[key]) {
        throw new ReferenceError(`Property "${String(key)}" does not exist.`)
      }

      return function() {
        next = false
        pending = true
        request = target[key].call(null, arguments[0])

        queueMicrotask(() => {
          if(!next && pending) {
            request.then(setter)
          }
          pending = false
        })
        return target
      }
    }
  })
}


/**
 * Change route
 * @param {string} path 
 * @param {object} data 
 */
export function route(path, data = {}) {
  request({data, type: 'route', path: new URL(path, window.location.origin)}).then(window.render)
}


/**
 * Arguments for generic request
 * @param {array} args
 */
function genericArgs([path, data]) {
  return {
    data,
    type: 'generic',
    path: new URL(path, location.origin)
  }
}


/**
 * Create body request
 * @param {object} data 
 */
function setPayload(data) {
  if(data.data.file) {
    data.body = formData(data.data)
  }
  else {
    data.headers = {
      'Content-Type': 'application/json'
    }
    data.body = JSON.stringify(data.data)
  }
  return data
}


/**
 * Form data
 * @param {object} data 
 */
function formData(data) {
  const form = new FormData()

  for(let i in data) {
    const item = data[i]

    if(isObj(item)) {
      form.append(i, JSON.stringify(item))
    }
    else {
      form.append(i, item)
    }
  }
  return form
}


/**
 * Create parameters
 * @param {object} args 
 */
function setQueries(args) {
  const data = args.data

  for(var k in data) {
    if(isArr(data[k])) {
      for(var i of data[k]) {
        args.path.searchParams.append(`${k}[]`, i)
      }
    }
    else if(isObj(data[k])) {
      for(var i in data[k]) {
        if(data[k][i]) {
          args.path.searchParams.append(`${k}[${i}]`, data[k][i])    
        }
      }
    }
    else {
      args.path.searchParams.append(k, data[k])
    }
  }

  return args
}


/**
 * HTTP request
 */
export function request({data, path, type, ...args}) {
  if(!REQUEST_TYPES.includes(type)) {
    throw new ReferenceError(`Invalid request type.`)
  }
  
  if(!path) {
    path = new URL(location.href)
  }

  const option = {
    method: 'GET',
    ...args,
    credentials: 'include',
    headers: merge({
      'X-Request-Type': type,
      'X-Request-Path': location.pathname
    }, args.headers)
  }
  window.requestType = type
  window.requestPath = location.pathname

  return fetch(path, option).then((res) => res.json())
}


/**
 * HTTP Request
 */
export default {get, post, pipe, route, request}