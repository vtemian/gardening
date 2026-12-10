const COMPONENT = /^[A-Z]/
const CONSTANT = /^[A-Z0-9_]+$/
const WRAPPERS = /^(memo|forwardRef|lazy)$/

function isFunction(ts, value) {
  return ts.isArrowFunction(value) || ts.isFunctionExpression(value)
}

function wrapped(ts, value) {
  const callee = ts.isCallExpression(value) ? value.expression : null
  const called = callee && (ts.isPropertyAccessExpression(callee) ? callee.name.text : callee.getText())

  return Boolean(called) && WRAPPERS.test(called)
}

function isComponentValue(ts, value) {
  return Boolean(value) && (isFunction(ts, value) || wrapped(ts, value))
}

export function components(ts, file) {
  const declared = file.statements.flatMap(statement => {
    if (ts.isFunctionDeclaration(statement) && statement.name && statement.body) {
      return [statement]
    }

    const list = ts.isVariableStatement(statement) ? [...statement.declarationList.declarations] : []

    return list.filter(declaration => ts.isIdentifier(declaration.name) && isComponentValue(ts, declaration.initializer))
  })

  return declared.filter(node => COMPONENT.test(node.name.text) && !CONSTANT.test(node.name.text))
}

export function rendering(ts, component) {
  let value = ts.isFunctionDeclaration(component) ? component : component.initializer

  while (value && ts.isCallExpression(value) && wrapped(ts, value)) {
    value = value.arguments[0]
  }

  return value && (ts.isFunctionDeclaration(value) || isFunction(ts, value)) ? value : null
}
