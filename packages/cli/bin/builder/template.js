
import React from 'react'
import * as client from '@vindo/react/client'

/**
 * This will be the holder of all components that will be imported
 */
const pages = {}
const components = {}

/**
 * All imports from root component (react/index) will be here
 */
{IMPORTS}
/**
 * All components from react/components will be here
 */
{COMPONENTS}


if(components.head || components.body) {
  throw new SyntaxError(`Component name '${components.head ? 'head' : 'body'}' is reserved for internal use.`)
}

components.head = function head(meta) {
  const {props:{children}} = React.cloneElement((
    {HEAD_COMPONENT}
  ))
  return children
}

components.body = function body({meta}) {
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
      return child
    }

    const data = arguments[0]
    if(!data.children) {
      delete data.children
    }
    return React.cloneElement(child, {key, onChange, ...data})
  })
}

client.render(document, {pages, components})