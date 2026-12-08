'use client'
import { useState } from 'react'

import { Button, RadioGroup, RadioItemType, RadioValue } from '@/components'
import { sleep } from '@/utils'
import { toast } from 'sonner'

/* ========================================================================

======================================================================== */

export const ControlledRadioDemo = () => {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [radioGroupValue, setRadioGroupValue] = useState<RadioValue>('')
  const [radioGroupError, setRadioGroupError] = useState('')
  const [radioGroupTouched, setRadioGroupTouched] = useState(false)

  /* ======================
    validateRadioGroup()
  ====================== */

  const validateRadioGroup = (value?: RadioValue) => {
    value = typeof value === 'string' ? value : radioGroupValue
    let error = ''

    if (typeof value !== 'string') {
      error = 'Invalid type'
      setRadioGroupError(error)
      return error
    }

    if (value.length < 1) {
      error = 'Required'
      setRadioGroupError(error)
      return error
    }

    setRadioGroupError('')
    return ''
  }

  /* ======================
        validate()
  ====================== */

  const validate = () => {
    const errors: string[] = []
    const touchers: React.Dispatch<React.SetStateAction<boolean>>[] = [setRadioGroupTouched]

    touchers.forEach((toucher) => {
      toucher(true)
    })

    const validators: (() => string)[] = [validateRadioGroup]

    validators.forEach((validator) => {
      const error = validator()
      if (error) {
        errors.push(error)
      }
    })

    if (errors.length >= 1) {
      return { isValid: false, errors: errors }
    }

    return { isValid: true, errors: null }
  }

  /* ======================
      handleSubmit()()
  ====================== */

  const handleSubmit = async (e: any) => {
    e.preventDefault()

    const { isValid } = validate()

    if (!isValid) {
      toast.error('Unable to submit the form!')
      return
    }

    setIsSubmitting(true)

    const requestData = {
      radioGroupValue
    }

    try {
      // Make API request, etc.
      await sleep(1500)
      console.log('requestData:', requestData)
      toast.success('Form validation success!')

      // setFormKey((prev) => prev + 1)
      setIsSubmitting(false)

      setRadioGroupValue('')
      setRadioGroupError('')
      setRadioGroupTouched(false)
    } catch (err) {
      console.log(err)
      toast.error('Unable to submit the form!')
    }
  }

  /* ======================
      renderRadioGroup()
  ====================== */

  const renderRadioGroup = () => {
    const radioItems: RadioItemType[] = [
      {
        labelProps: {
          children: 'Red'
        },

        radioProps: {
          value: 'red'
        }
      },
      {
        labelProps: {
          children: 'Orange'
        },

        radioProps: {
          value: 'orange'
        }
      },

      {
        labelProps: {
          children: 'Yellow'
        },

        radioProps: {
          value: 'yellow'
        }
      },
      {
        labelProps: {
          children: 'Green'
        },
        radioProps: {
          value: 'green'
        }
      },
      {
        labelProps: {
          children: 'Blue'
        },

        radioProps: {
          value: 'blue'
        }
      },
      {
        labelProps: {
          children: 'Purple'
        },

        radioProps: {
          value: 'purple'
        }
      }
    ]

    return (
      <RadioGroup
        error={radioGroupError}
        touched={radioGroupTouched}

        onBlur={(value) => {
          if (!radioGroupTouched) {
            setRadioGroupTouched(true)
          }
          validateRadioGroup(value)
        }}
        onChange={(value) => {
          setRadioGroupValue(value)
          if (radioGroupTouched) {
            validateRadioGroup(value)
          }
        }}
        value={radioGroupValue}

        labelProps={{
          children: 'Radio Colors'
        }}

        rootProps={
          {
            // onBlur: (value) => {
            //   if (!radioGroupTouched) {
            //     setRadioGroupTouched(true)
            //   }
            //   validateRadioGroup(value)
            // },
            // onChange: (value) => {
            //   setRadioGroupValue(value)
            //   if (radioGroupTouched) {
            //     validateRadioGroup(value)
            //   }
            // },
            // value: radioGroupValue
          }
        }

        items={radioItems}

        name='radio-colors'
      />
    )
  }

  /* ======================
          return
  ====================== */

  return (
    <>
      <form
        className='bg-card mx-auto max-w-200 space-y-6 rounded-xl border p-6 shadow'
        // key={formKey}
        onSubmit={(e) => {
          e.preventDefault()
        }}
        noValidate
      >
        {renderRadioGroup()}

        <Button loading={isSubmitting} className='flex w-full' type='button' variant='success' onClick={handleSubmit}>
          {isSubmitting ? 'Submitting...' : 'Submit'}
        </Button>
      </form>
    </>
  )
}
