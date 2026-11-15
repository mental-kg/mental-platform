type Expression = (x: number) => number;
const functions: Record<string, (x: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sqrt: Math.sqrt,
  abs: Math.abs,
  exp: Math.exp,
  log: Math.log,
  ln: Math.log,
};

/** Small arithmetic grammar: no JavaScript, property access, assignments or globals. */
export function compileGraphExpression(source: string): Expression {
  if (source.length > 500) throw new Error('Формула слишком длинная');
  const tokens: string[] = [];
  const token =
    /\s*(?:(\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|([a-zA-Z]+)|([+\-*/^()]))/y;
  let cursor = 0;
  while (cursor < source.trimEnd().length) {
    token.lastIndex = cursor;
    const match = token.exec(source);
    if (!match) throw new Error('Недопустимый символ в формуле');
    tokens.push(match[0].trim());
    cursor = token.lastIndex;
    if (tokens.length > 200) throw new Error('Слишком сложная формула');
  }
  let position = 0;
  let depth = 0;
  const take = () => tokens[position++];
  const peek = () => tokens[position];
  function primary(): Expression {
    if (++depth > 32) throw new Error('Слишком сложная формула');
    const current = take();
    let result: Expression;
    if (current === '(') {
      result = sum();
      if (take() !== ')') throw new Error('Не закрыта скобка');
    } else if (current === 'x') result = (x) => x;
    else if (current === 'pi') result = () => Math.PI;
    else if (current === 'e') result = () => Math.E;
    else if (current && Object.hasOwn(functions, current)) {
      if (take() !== '(') throw new Error('Нужны скобки функции');
      const argument = sum();
      if (take() !== ')') throw new Error('Не закрыта скобка');
      const fn = functions[current];
      result = (x) => (fn ? fn(argument(x)) : NaN);
    } else if (current && Number.isFinite(Number(current))) {
      const value = Number(current);
      result = () => value;
    } else throw new Error('Неизвестное выражение');
    depth--;
    return result;
  }
  function power(): Expression {
    const left = primary();
    if (peek() === '^') {
      take();
      const right = unary();
      return (x) => left(x) ** right(x);
    }
    return left;
  }
  function unary(): Expression {
    if (peek() === '-' || peek() === '+') {
      if (++depth > 32) throw new Error('Слишком сложная формула');
      const sign = take();
      const child = unary();
      depth--;
      return sign === '-' ? (x) => -child(x) : child;
    }
    return power();
  }
  function product(): Expression {
    let result = unary();
    while (peek() === '*' || peek() === '/') {
      const op = take();
      const left = result;
      const right = unary();
      result =
        op === '*' ? (x) => left(x) * right(x) : (x) => left(x) / right(x);
    }
    return result;
  }
  function sum(): Expression {
    let result = product();
    while (peek() === '+' || peek() === '-') {
      const op = take();
      const left = result;
      const right = product();
      result =
        op === '+' ? (x) => left(x) + right(x) : (x) => left(x) - right(x);
    }
    return result;
  }
  const result = sum();
  if (position !== tokens.length) throw new Error('Лишний текст в формуле');
  return (x) => {
    const value = result(x);
    return Number.isFinite(value) ? value : NaN;
  };
}
