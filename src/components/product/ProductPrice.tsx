import { cn } from '@/utils'

type ProductPriceProps = {
  className?: string
  value: number
}

/* ========================================================================

======================================================================== */

export const ProductPrice = ({ className = '', value }: ProductPriceProps) => {
  // ⚠️ There's better ways to do this...
  const stringValue = value.toFixed(2)
  const [integerValue, floatValue] = stringValue.split('.') // Get the int/float

  return (
    <p className={cn('text-2xl', className)}>
      <span className='align-super text-xs'>$</span>
      {integerValue}
      <span className='align-super text-xs'>.{floatValue}</span>
    </p>
  )
}
