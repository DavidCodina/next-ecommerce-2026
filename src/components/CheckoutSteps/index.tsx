import React from 'react'
import { cn } from '@/utils'

const steps = ['User Login', 'Shipping Address', 'Payment Method', 'Place Order']

/* ========================================================================

======================================================================== */

export const CheckoutSteps = ({ current = 0 }) => {
  return (
    <div className='mb-8 flex flex-col flex-wrap items-center justify-between gap-x-2 gap-y-3 lg:flex-row'>
      {steps.map((step, index) => (
        <React.Fragment key={step}>
          <div
            className={cn(
              'min-w-36 rounded-full p-1 text-center text-xs font-medium text-white',
              index === current ? 'bg-primary' : 'bg-secondary opacity-65'
            )}
          >
            {step}
          </div>
          {step !== 'Place Order' && (
            <div className='mx-2 w-full max-w-32 flex-1 bg-neutral-500/50 py-[0.5px] lg:max-w-none' />
          )}
        </React.Fragment>
      ))}
    </div>
  )
}
