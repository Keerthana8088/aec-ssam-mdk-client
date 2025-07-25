/*!
 * Copyright 2024 Mirata Software LLC
 */

/**
 * Open URL request message structure
 */
export interface OpenUrlRequest {
  url: string
  params: Record<string, unknown>
}
