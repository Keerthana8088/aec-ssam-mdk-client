/*!
 * Copyright 2023  Mirata Software
 */

import { FormDefinitionMetaData } from "../forms-common-interfaces/formDefinitionMetaData"
import { APIFormInstanceMetaData } from "../forms-engine/form-instance-api-metadata"

/** Type interface for parameters */
export interface OrganizationParam {
  organizationId?: string
}

/** Type interface for parameters */
export interface IdVersionParam extends OrganizationParam {
  id: string
  version: string
}

export interface ImageDataParams {
  imageId: string
  s3URL: string
  contentType: string
}

export interface SubmissionImageDataParams extends ImageDataParams {
  submissionId: string
}

/** OData Metadata block */
export interface ODataMetadata {
  __metadata: {
    id: string
    uri: string
    type?: string
  }
}

/** OData Payload for collections */
export interface ODataPayload<P> {
  d: P | (P & ODataMetadata)
}

/** OData Payload for collections */
export interface ODataCollectionPayload<P> {
  d: {
    results: Array<P | (P & ODataMetadata)>
    __count?: number
    __next?: string
    __delta?: string
  }
}

/** OData Payload for FormDefinitionMetaData */
export interface ODataFormDefinitionMetaData extends Omit<FormDefinitionMetaData & ODataMetadata, "description" | "dependencies" | "updatedAt" | "uxForm"> {
  // these will be transformed to primitive types (that's why they are omitted)
  description: string | null
  dependencies: string
  updatedAt: string | null
  // these will be added
  definition: string
  uxForm: boolean
}

//** Describes an entity record read from the "FormDefinitionMeta" entity set */
export type ODataFormDefinitionMeta = Omit<ODataFormDefinitionMetaData, "__metadata">

/** OData Payload for ODataFormSubmissionMetaData */
export interface ODataFormSubmissionMetaData
  extends Omit<
    APIFormInstanceMetaData & ODataMetadata,
    | "submission"
    | "assignedTo"
    | "assignedAt"
    | "submittedAt"
    | "createdAt"
    | "headerInfo"
    | "responseData"
    | "backendUpdateList"
    | "transitionLogEntry"
    | "dependencies"
    | "images"
  > {
  // these will be transformed to primitive types (that's why they are omitted)
  assignedTo: string | null
  assignedAt: string | null
  submittedAt: string | null
  createdAt: string | null
  headerInfo: string
  responseData: string
  backendUpdateList: string
  transitionLogEntry: string | null
  dependencies: string | null
  images: string | null
  // this will be added
  submission: string
}

//** Describes an entity record read from the "FormSubmissionMeta" entity set */
export type ODataFormSubmissionMeta = Omit<ODataFormSubmissionMetaData, "__metadata">

export interface GoneReponse {
  status: 410
}
