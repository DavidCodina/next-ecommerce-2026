'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'

import { formatZodErrors, stripObjectOf } from '@/utils'
import { Button, Input, Select, SelectGroup, SelectLabel, SelectItem, SelectValueType } from '@/components'
import { updateUser } from '@/actions'
import { AdminUpdateUserFormSchema, AdminUpdateUserSchema } from '@/lib/validators'

import type { User } from '@/types'

type AdminUpdateUserSchemaInput = z.input<typeof AdminUpdateUserSchema>

type UpdateUserFormProps = {
  user: User
}

/* ========================================================================

======================================================================== */

export const UpdateUserForm = ({ user }: UpdateUserFormProps) => {
  const router = useRouter()

  /* ======================
        state & refs
  ====================== */

  const [isPending, startTransition] = useTransition()

  const [email, setEmail] = useState(() => {
    if (user && typeof user === 'object' && typeof user.email === 'string') {
      return user.email
    }
    return ''
  })

  const [name, setName] = useState(() => {
    if (user && typeof user === 'object' && typeof user.name === 'string') {
      return user.name
    }
    return ''
  })

  const [role, setRole] = useState<SelectValueType>(() => {
    if (user && typeof user === 'object' && typeof user.role === 'string') {
      return user.role
    }
    return ''
  })

  /* ======================
        handleSubmit
  ====================== */

  const handleSubmit = async (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
    e.preventDefault()
    if (isPending) return

    /* ======================
            Validation
    ====================== */

    const {
      data: zodData,
      error: zodError,
      success: zodSuccess
    } = AdminUpdateUserFormSchema.safeParse({
      name,
      role
      // email
    })

    if (zodSuccess === false) {
      const _formattedZodErrors = formatZodErrors(zodError)
      // ! console.log(formattedZodErrors)
      // ! This is temporary. Ultimately, we want errors to be
      // ! distributed to the individual fields.
      toast.error('All fields are required.')
      return
    }

    ///////////////////////////////////////////////////////////////////////////
    //
    // The updateUser() server action behaves like a PATCH endpoint. It's input
    // values are all optional. However, the derived AdminUpdateUserFormSchema
    // changes that so all values are required. Consequently, there's no need
    // to strip out falsy values, but it also doesn't hurt.
    //
    ///////////////////////////////////////////////////////////////////////////

    const strippedZodData = stripObjectOf({
      object: zodData,
      filterFunc: (value, _key) => {
        if (typeof value === 'string' && value.trim().length === 0) {
          return false
        }
        return true
      }
    }) as Partial<typeof zodData>

    const adminUpdateUserInput: AdminUpdateUserSchemaInput = { ...strippedZodData }

    startTransition(async () => {
      try {
        const {
          // code,
          // data,
          // # Eventually use errors to programmatically update form.
          errors,
          message,
          success
        } = await updateUser(user.id, adminUpdateUserInput)

        if (success !== true) {
          toast.error(message)

          // ! Temporary...
          if (Array.isArray(errors)) {
            console.log(errors)
          }
          return
        }

        toast.success(message)

        /* ======================
          Post-success cleanup
        ====================== */

        setName('')
        setEmail('')
        setRole('')

        router.push('/admin/users')
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'An error occurred.')
      } finally {
        // ...
      }
    })
  }

  /* ======================
      renderRoleSelect()
  ====================== */

  const renderRoleSelect = () => {
    return (
      <Select
        id='role'

        labelProps={{
          children: 'Select Role',
          labelRequired: true
        }}

        selectProps={{
          value: role,
          name: 'role'
        }}

        // error={selectError}

        // onBlur={(value) => {
        //   if (!selectTouched) {
        //     setSelectTouched(true)
        //   }
        //   validateSelect(value)
        // }}
        onChange={(value) => {
          setRole(value)
          // if (selectTouched) {
          //   validateSelect(value)
          // }
        }}
        placeholder={<span className=''>Select Role...</span>}

        // touched={selectTouched}
      >
        <SelectGroup>
          <SelectLabel>Role</SelectLabel>
          <SelectItem value='USER'>User</SelectItem>
          <SelectItem value='ADMIN'>Admin</SelectItem>
        </SelectGroup>
      </Select>
    )
  }

  /* ======================
          return
  ====================== */

  return (
    <form
      onSubmit={(e) => e.preventDefault()}
      className='bg-card mx-auto max-w-xl space-y-4 rounded-lg border p-4 shadow'
      noValidate
    >
      {/* Email 
      ⚠️ Note: The tutorial actually had this Input disabled.
      Presumably, it was only included to help the admin visually
      verify who the user being updated is. In practice, if you 
      change the email directly on the user record it could potentially 
      make Better Auth get out of sync. 
      
      That said, being able to update a user's email and even password is
      a valid feature for an admin to want. Consequently, we may want to 
      enable this Input and the corresponding server action functionality
      later once there's a better understanding of the Better Auth Implications.*/}

      <Input
        labelProps={{
          children: 'Email',
          labelRequired: true
        }}

        inputProps={{
          autoComplete: 'off',
          disabled: true,
          name: 'email',
          onChange: (e) => setEmail(e.target.value),
          placeholder: 'Email...',
          spellCheck: false,
          type: 'email',
          value: email
        }}
      />

      {/* Name */}

      <Input
        labelProps={{
          children: 'Full Name',
          labelRequired: true
        }}

        inputProps={{
          autoComplete: 'off',
          name: 'name',
          onChange: (e) => setName(e.target.value),
          placeholder: 'Full Name...',
          spellCheck: false,
          type: 'text',
          value: name
        }}
      />

      {/* Role */}

      {renderRoleSelect()}

      <Button className='flex w-full' loading={isPending} type='button' onClick={handleSubmit}>
        {isPending ? 'Submitting' : 'Submit'}
      </Button>
    </form>
  )
}
