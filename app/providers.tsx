'use client'

import type { ReactNode } from 'react'
import { PreferencesProvider } from '../lib/preferences'

export default function Providers({ children }: { children: ReactNode }) {
  return <PreferencesProvider>{children}</PreferencesProvider>
}
