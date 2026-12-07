/**
 * Lightweight replacement for the original `prop-types` based
 * `ctx.makeProp(...)` validation.
 *
 * Usage is intentionally close to the original controllers:
 *
 * ```ts
 * const params = makeProp(ctx.data, {
 *   uid: types.number().isRequired(),
 *   follow: types.bool().isRequired(),
 * })
 * if (!params) return badRequest() // params not enough
 * ```
 *
 * Semantics kept from the original:
 *  - missing / wrongly typed required values make the whole check fail;
 *  - optional values that are missing simply stay `undefined`;
 *  - only declared keys are returned.
 */
export class PropType<T> {
  private readonly parseValue: (value: unknown) => T | undefined
  readonly required: boolean

  constructor(parse: (value: unknown) => T | undefined, required = false) {
    this.parseValue = parse
    this.required = required
  }

  isRequired(): PropType<T> {
    return new PropType<T>(this.parseValue, true)
  }

  parse(value: unknown): T | undefined {
    return this.parseValue(value)
  }
}

export const types = {
  string: () =>
    new PropType<string>((value) => (typeof value === 'string' ? value : undefined)),
  number: () =>
    new PropType<number>((value) =>
      typeof value === 'number' && !Number.isNaN(value) ? value : undefined
    ),
  bool: () =>
    new PropType<boolean>((value) => (typeof value === 'boolean' ? value : undefined)),
  array: () => new PropType<unknown[]>((value) => (Array.isArray(value) ? value : undefined)),
  object: () =>
    new PropType<Record<string, unknown>>((value) =>
      typeof value === 'object' && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined
    ),
  any: () => new PropType<unknown>((value) => value),
}

export type Shape = Record<string, PropType<unknown>>

export type ShapeResult<S extends Shape> = {
  [K in keyof S]: S[K] extends PropType<infer T> ? T : never
}

/**
 * Validate `source` against `shape`. Returns `null` when a required value is
 * missing or has the wrong type (the caller responds with HTTP 400, exactly
 * like the original controllers).
 */
export function makeProp<S extends Shape>(
  source: unknown,
  shape: S
): ShapeResult<S> | null {
  const input =
    source && typeof source === 'object' && !Array.isArray(source)
      ? (source as Record<string, unknown>)
      : {}

  const result: Record<string, unknown> = {}
  const errors: string[] = []

  for (const key of Object.keys(shape)) {
    const prop = shape[key]
    const value = prop.parse(input[key])
    if (value === undefined) {
      if (prop.required) {
        errors.push(`"${key}" is required`)
      }
      continue
    }
    result[key] = value
  }

  if (errors.length > 0) {
    console.warn('[makeProp] invalid request params:', errors.join('\n'))
    return null
  }

  return result as ShapeResult<S>
}

export default makeProp
