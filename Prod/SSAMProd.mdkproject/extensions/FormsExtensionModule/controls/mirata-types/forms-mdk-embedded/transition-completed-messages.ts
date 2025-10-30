/*!
 * Copyright 2024 Mirata Software LLC
 */

// Note: The following two imports need to be on separate lines due to how
// this file is consumed by the "forms-mdk-extension-control" project (see
// "scripts/install-types.sh" in that project).
/* eslint-disable import/no-duplicates */
import { APIFormInstanceMetaData } from "../forms-engine/form-instance-api-metadata"
import { EmbeddedIntegrationEventData } from "../forms-engine/workflow/embedded-integration-event-data"

/**
 * Type for the structure of the message sent to the integration application
 * when a form transition has completed execution that has the "save form"
 * attribute enabled or that contains one or more integration actions defined
 * of type "embedded integration event" that invoke integration functionality.
 */
export interface FormSubmissionData {
  apiFormInstanceMetadata: APIFormInstanceMetaData
  formData: Record<string, unknown>
  isValid: boolean
}

export interface TransitionCompletedData {
  // id: number
  saveForm: boolean
  formSubmissionData: FormSubmissionData
  embeddedIntegrationEvents?: Array<EmbeddedIntegrationEventData>
}
