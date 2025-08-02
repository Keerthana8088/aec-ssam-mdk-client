/*!
 * Copyright 2025 Mirata Software LLC
 */

import { EmittableError } from "./emit-error"

/**
 * Renderer error notification message structure
 */
export interface RendererError {
  error: EmittableError
  localContext?: Record<string, unknown>
}
