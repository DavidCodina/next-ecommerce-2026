'use client'

import * as React from 'react'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger
} from '../'

import { Button } from '../../Button'

/* ========================================================================

======================================================================== */

export const DrawerDemo1 = () => {
  return (
    <Drawer>
      {/* Button has an asChild prop:

        <Button asChild variant='primary' size='sm'>
          <DrawerTrigger>Open Drawer</DrawerTrigger>
        </Button> 

      But so does Vaul's DrawerPrimitive.Trigger: */}

      <DrawerTrigger asChild>
        <Button variant='primary' size='sm'>
          Open Drawer
        </Button>
      </DrawerTrigger>

      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Are you absolutely sure?</DrawerTitle>
          <DrawerDescription>This action cannot be undone.</DrawerDescription>
        </DrawerHeader>

        <DrawerFooter>
          <Button>Submit</Button>

          {/* 
          <Button asChild variant='secondary'>
            <DrawerClose>Cancel</DrawerClose>
          </Button> 
          */}

          <DrawerClose asChild>
            <Button variant='secondary'>Cancel</Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
