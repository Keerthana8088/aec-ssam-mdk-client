/*!
 * Copyright 2024 Mirata Software
 */

import { EmittableError } from "./emit-error"

export type AlertWindowMessage = string

export interface ConsoleWindowMessage {
  level: string
  message: string
}

export interface OnErrorWindowMessage {
  event: string
  source?: string
  lineno?: number
  colno?: number
  error?: EmittableError
}
