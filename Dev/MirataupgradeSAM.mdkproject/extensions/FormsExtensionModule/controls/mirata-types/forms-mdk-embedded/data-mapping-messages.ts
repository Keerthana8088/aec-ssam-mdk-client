/*!
 * Copyright 2024 Mirata Software LLC
 */
import { FieldType } from "../forms-engine/field-types"

export interface DataMappingRequest {
  mappingId: string
  type: FieldType
  integrationName: string
}
