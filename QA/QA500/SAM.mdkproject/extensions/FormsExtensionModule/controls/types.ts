/*!
 * Copyright 2023 Mirata Software
 */
// eslint-disable-next-line import/no-unresolved
import { IContext } from "mdk-core/context/IContext"
import { FormSubmissionData } from "./mirata-types/forms-mdk-embedded/transition-completed-messages"
import { FormUser } from "./mirata-types/forms-engine/form-user"
import { LogContextData } from "./mirata-types/forms-common-interfaces/log-context"
import { ODataFormDefinitionMeta } from "./mirata-types/forms-odata-interface-layer/types"

// Apply more restrictive Mirata-specific typing to the WebViewInterface class
// functions utilized by the Mirata logic

// Defines the parameters that are passed to the Mirata MDK Extension Control
// by the MDK integration application
export interface FormInputParameters {
  // Data that helps define the SSAM operational context the Mirata MDK Extension
  // Control was invoked from and will be included in LogInfo records.
  contextData: ExtensionProperties["ContextData"]
  // The ID of the Mirata form to render
  formId: ExtensionProperties["FormId"]
  // The metadata action to call to retrieve Mirata Forms image data from the
  // local OData data store
  formImageDataAction: ExtensionProperties["FormImageDataAction"]
  // The metadata rule to call to create a new, or update an existing, Form
  // Submisstion record in the Submissions entity set
  formSave: ExtensionProperties["FormSave"]
  // The MDK action or rule that presents a confirmation message that the form
  // in context has been saved
  formSaveConfirm: ExtensionProperties["FormSaveConfirm"]
  // The Mirata OData service descriptor
  formService: ExtensionProperties["FormService"]
  // The OData query options required to query the Form Submission OData Entity
  // set for any existing submission records associated with the form being
  // rendered
  formSubmissionQueryOptions: ExtensionProperties["FormSubmissionQueryOptions"]
  // The metadata action to call to retrieve Mirata submission image data from
  // the local OData data store
  formSubmissionImageDataAction: ExtensionProperties["FormSubmissionImageDataAction"]
}

export interface ExtensionProperties {
  ContextData: string
  FormId: string
  FormImageDataAction: string
  FormSave: string
  FormSaveConfirm: string
  FormService: string
  FormSubmissionQueryOptions: string
  FormSubmissionImageDataAction: string
}

// Defines a Mirata Data Table row as it is stored in the local OData entity set ("DataTableData")
export interface FormDataTableData {
  id: string
  parentId?: string
  dataTableId: string
  organizationId: string
  key: string
  value: string
  updatedBy: string
  updatedAt: number
}

// Defines a Mirata Data Table Master definition as it is stored in the local OData entity set ("DataTableMasters")
export interface FormDataTableMasterData {
  id: string
  organizationId: string
  name: string
  description?: string
  tableType: string
  tableStorageType: string
  valueFieldJSONSchema: string
  externalDataTableInfo?: string
  dataTableQueryList: string
  status: boolean
  updatedBy: string
  updatedAt: number
}

// Defines an Integration Action (Event) definition as it is stored in the local OData entity set ("Events")
export interface IntegrationEventData {
  id: string
  definition: string
  updatedAt: number
}

export interface ActionData {
  Name: string
  Properties: Record<string, unknown>
}

export interface MirataFormsClientData {
  FormSubmissionData?: FormSubmissionData
  FormRuleInputData?: Record<string, unknown>
  SubmissionQueryOptions?: string
  Definition?: ODataFormDefinitionMeta
  FormUser?: FormUser
  LogInfo?: LogInfo
  ErrorInfo?: ErrorInfo
}

export interface LogInfo {
  error?: Error | string | Record<string, unknown>
  info?: string
  data?: Partial<LogContextData>
}

export interface ErrorInfo {
  title?: string
  message?: string
  okButtonText?: string
  cancelButtonText?: string
  fatal?: boolean
}

export enum ErrorClass {
  fatal, // Errors that occur before the Mirata form can be rendered; user is notified, error is logged
  nonFatal, // Errors that occur after the Mirata form has been rendered; user is notfied, error is logged
  logOnly, // Errors that occur after the Mirata form has been rendered; user is not notfied, error is logged
  notifyOnly // Errors that occur after the Mirata form has been rendered; user is notfied, error is not logged
}

export enum ErrorMessage {
  camera = "There is a problem accessing the camera!",
  form = "There is a problem with the form!",
  formNotFound = "The Mirata form was not found!",
  invalidFormFields = "Form fields are invalid",
  invalidDialogFields = "Fields are invalid",
  locationData = "There is a problem obtaining location data!",
  mirataImage = "There is a problem with a Mirata form image!",
  nativeImage = "There is a problem selecting an image!",
  photo = "There is a problem processing the photo!",
  save = "There is a problem saving the form!",
  submissionImage = "There is a problem with a Mirata submission image!",
  userRoles = "There is a problem obtaining Mirata user's roles!",
  transition = "There is a problem with the transition!",
  website = "There is a problem opening the website!"
}

export enum FormDataFormat {
  object,
  string
}

export enum ExternalCommand {
  saveForm = "save-form",
  saveFormWithConfirmation = "save-form-confirm",
  unlockForm = "unlock-form"
}

export enum ExternalCommandResult {
  error = 0,
  success
}

export interface ExtensionControlCommand {
  command: ExternalCommand
  data?: Record<string, unknown>
}

export interface ExtensionControlCommandResult {
  result: ExternalCommandResult
  data?: Record<string, unknown>
  error?: Error
}

export enum ActionBarItems {
  unlockedDisabled = "FormUnlockDisabled",
  lockedEnabled = "FormLockEnabled",
  lockedDisabled = "FormLockDisabled",
  saveEnabled = "FormSaveEnabled",
  saveDisabled = "FormSaveDisabled"
}

export interface UxConfigurationData {
  Key: string
  Initial: string
  Evaluation: string
  Binding: string
  Default: string
  Display: string
}

export interface UxEvalValueParameters {
  column: string
  idm: string
  value: string | null
}

export interface UxEvalValues {
  [column: string]: string
}

export interface UxEvalQualifiers extends UxEvalValues {
  form: string
}

export interface UxEvalResult {
  formId: string
  eieId: string
  context: IContext
}

export interface DataMappingDefinition {
  "integration-data": string
  context?: string
  type?: string
  format?: string
}
