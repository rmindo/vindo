
import React from 'react'
import * as client from '@vindo/react/client'

/**
 * This will be the holder of all components that will be imported
 */
const data = {}

/**
 * Template for components to be imported
 */
{IMPORTED_COMPONENTS}
{REACT_COMPONENTS}


if(data.head || data.body) {
  throw new SyntaxError(`Component name '${data.head ? 'head' : 'body'}' is reserved for internal use.`)
}

data.head = function head(meta) {
  const {props:{children}} = React.cloneElement((
    {HEAD_COMPONENT}
  ))
  return children
}

data.body = function body({meta}) {
  var {props:{children}} = React.cloneElement(({BODY_COMPONENT}))

  if(!Array.isArray(children)) {
    children = React.Children.toArray(children)
  }

  function onChange(data) {
    if(data.title) {
      document.title = data.title
    }
  }

  return React.Children.map(children, (child, key) => {
    if(!child) {
      return
    }
    return React.cloneElement(child, {key, onChange, ...arguments[0]})
  })
}

client.render(document, data)