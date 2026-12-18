import { refresh } from 'next/cache'
import 'server-only'

export async function reloadPage() {
  'use server'
  refresh()
}
