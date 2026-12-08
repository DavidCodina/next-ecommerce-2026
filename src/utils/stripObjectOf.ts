type FilterFunction = (value: unknown, key?: string) => boolean

type StripObjectOfArg<T> = {
  object: T
  values?: readonly unknown[]
  filterFunc?: FilterFunction
}

/* ========================================================================
   
======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// Usage:
//
//   const testObj = { firstName: 'David', middleName: '   ', lastName: 'Codina', nickname: '', age: undefined,  active: true }
//
//   const filterFunc: FilterFunction = (value, _key) => {
//     if (typeof value === 'string' && value.trim().length === 0) { return false }
//     return true
//   }
//
//   const stripped = stripObjectOf({
//     object: testObj,
//     values: [undefined, ''],
//     filterFunc: filterFunc
//   })
//
//   console.log(stripped)
//
///////////////////////////////////////////////////////////////////////////

export function stripObjectOf<T extends Record<string, unknown>>({
  object,
  values = [],
  filterFunc
}: StripObjectOfArg<T>): Partial<T> {
  return Object.fromEntries(
    Object.entries(object).filter(([key, value]) => {
      if (Array.isArray(values)) {
        if (values.includes(value)) return false
      }

      if (typeof filterFunc === 'function') {
        const condition = filterFunc(value, key)
        if (typeof condition === 'boolean') {
          return condition
        }
      }
      return true
    })
  ) as Partial<T>
}
