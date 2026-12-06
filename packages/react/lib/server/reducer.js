/*
 * @vindo/react
 * Copyright(c) 2025 Ruel Mindo
 * MIT Licensed
 */

'use strict'


import util from '@vindo/react/util'



/**
 * Default
 */
export default {
  reduce,
  getDiff
}

/**
 * Constructs the hierarchical path of an element.
 * The index represents the element's position among its siblings.
 * @param {object} parent
 * @param {number} index
 */
function getPath(parent, index) {
  return `${parent}.${index}`
}

/**
 * Normalize children as array
 * @param {array|object} children
 */
function toArray(children) {
  if(!util.isArr(children)) {
    children = [children]
  }
  return children
}


/**
 * Deeply compares two values.
 * This is used to determine whether React props have changed.
 * @param {object} obj1
 * @param {object} obj2
 * @param {object} visited
 */
function equal(obj1, obj2, visited = new WeakMap()) {
  if(Object.is(obj1, obj2)) return true

  /**
   * Primitive values or null values cannot be recursively compared.
   */
  if(typeof obj1 !== 'object' || obj1 === null || typeof obj2 !== 'object' || obj2 === null) {
    return false
  }
  /**
   * Different object constructors indicate different value types.
   */
  if(obj1.constructor !== obj2.constructor) return false
  /**
   * Prevents infinite recursion when comparing circular objects.
   */
  if(visited.get(obj1) === obj2) return true
  visited.set(obj1, obj2)
  /**
   * Compares Date values using their timestamps.
   */
  if(obj1 instanceof Date) {
    return obj1.getTime() === obj2.getTime()
  }
  /**
   * Compares regular expressions by their string representation.
   */
  if(obj1 instanceof RegExp) {
    return obj1.toString() === obj2.toString()
  }
  /**
   * Compares Map and Set entries.
   */
  if(obj1 instanceof Map || obj1 instanceof Set) {
    if(obj1.size !== obj2.size) return false

    const values1 = [...obj1]
    const values2 = [...obj2]

    return values1.every((value, index) => equal(value, values2[index], visited))
  }
  /**
   * Retrieves all own properties from both objects.
   */
  const keys1 = Reflect.ownKeys(obj1)
  const keys2 = Reflect.ownKeys(obj2)
  /**
   * Different property counts mean the objects are not equal.
   */
  if(keys1.length !== keys2.length) return false
  /**
   * Recursively compares every property.
   */
  return keys1.every(key =>
    Object.prototype.hasOwnProperty.call(obj2, key) && equal(obj1[key], obj2[key], visited)
  )
}


/**
 * Compares the props of two React elements.
 * Only changed props are included in the returned object.
 * @param {object} oldProps 
 * @param {object} newProps
 */
function compareProps(oldProps, newProps) {
  const data = {}

  /**
   * Combines the property names from both elements.
   * This also detects properties that were removed.
   */
  const keys = new Set([
    ...Object.keys(oldProps),
    ...Object.keys(newProps)
  ])
  /**
   * Children are compared separately through recursive traversal.
   */
  keys.delete('children')
  /**
   * Checks each property for changes.
   */
  for(const key of keys) {
    if(!equal(oldProps[key], newProps[key])) {
      if(key in newProps) {
        data[key] = newProps[key]
      }
    }
  }
  return data
}


/**
 * Get the difference of two components
 * @param {object} oldComponent
 * @param {object} newComponent
 */
export function getDiff(oldComponent, newComponent) {
  const changes = []

  if(!oldComponent || !newComponent) {
    return changes
  }

  /**
   * Get the changes of the elements
   */
  function diffElement(oldElement, newElement, path = [0]) {
    const data = newElement

    /**
     * Handles new component added
     */
    if(!util.isValid(oldElement) && util.isValid(newElement)) {
      changes.push({path: path.slice(0, -2), name: data.type.name})
      return
    }
    
    /**
     * Handles text nodes and primitive values.
     */
    if(!util.isValid(oldElement) || !util.isValid(newElement)) {
      if(Array.isArray(data)) {
        if(!oldElement.every((v, i) => v == data[i])) {
          changes.push({path, data})
        }
      }
      else {
        if(!Object.is(oldElement, newElement)) {
          changes.push({path, data})
        }
      }
      return
    }

    /**
     * If the element types differ, the entire element must be replaced.
     */
    if(oldElement.type !== newElement.type) {
      return changes.push({path, data: data.props, type: util.isStr(data.type) ? data.type : data.type.name})
    }

    /**
     * Add to changes only when prop has changed.
     */
    const props = compareProps(oldElement.props, newElement.props)
    if(Object.keys(props).length) {
      changes.push({path, data: props})
    }

    const oldList = toArray(oldElement.props.children)
    const newList = toArray(newElement.props.children)
    /**
     * Recursively compares nested children.
     * This continues until the deepest child is reached.
     */
    if(newList.length && newList.every(v => !util.isValid(v))) {
      diffElement(oldList, newList, path)
    }
    else {
      newList.forEach((item, index) => {
        diffElement(oldList[index], item, getPath(path, index))
      })
    }
    return changes
  }

  return diffElement(oldComponent, newComponent)
}



/**
 * Reduce object to necessary props
 * @param {array|object} children 
 * @param {object} meta 
 */
export function reduce(children, meta) {

  /**
   * Traverse down to the deepest and last element.
   */
  function traverse(children) {
    return toArray(children).map((child, key) => {
      if(!child) return child

      if(util.isFunc(child.type)) {
        const name = child.type.name

        if(/^default_1/.test(name)) {
          throw new ReferenceError(`Component function must have a name, but received ${name}.`)
        }
        /**
         * We will use the data to hydrate the DOM
         */
        const data = {
          key,
          'data-name': name
        }
        /**
         * Add props if there's one
         */
        if(Object.keys(child.props).length) {
          data['data-props'] = util.stringify(child.props)
        }
        /**
         * If bundle is enabled, convert the component into single element
         * with the name and props else return the entire elements
         */
        if(meta.bundle) {
          return util.create('i', data)
        }
        else {
          const component = {
            [name]: () => {
              return util.clone(child.type(child.props), data)
            }
          }
          return util.create(component[name], {key})
        }
      }

      if(child.props?.children) {
        return util.clone(child, {key, ...child.props}, traverse(child.props.children))
      }
      return child
    })
  }
  return traverse(children)
}