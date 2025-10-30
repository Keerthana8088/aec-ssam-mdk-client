/*!
 * Copyright 2023 Mirata Software
 */
import { ControlProxy } from "mdk-core/context/ClientAPI"
import { APIFormInstanceAssignment } from "./mirata-types/forms-engine/form-instance-api-metadata"
import { FormUser } from "./mirata-types/forms-engine/form-user"
import { ODataFormSubmissionMeta } from "./mirata-types/forms-odata-interface-layer/types"
import { FormDataFormat } from "./types"

type type = "string" | "number"

export class FormSubmission {
  private _controlProxy: ControlProxy
  private _formService: string
  private _formSubmissionQueryOptions: string

  /**
   * Class constructor
   * @param controlProxy provides MDK application access to a control, and
   *    provides a control with access to an MDK context; extends the ClientAPI
   *    class which implements the IClientAPI interface
   * @param formService the reference to the Mirata service that provides an
   *    OData-based data interface to the the cloud-based Mirata API
   * @param formSubmissionQueryOptions the OData-formated query options (akin
   *    to a SQL 'where" clause) used to retrieve the submission(s) for the
   *    unique combination of a form definition and a specific integration
   *    application data context
   */
  constructor(controlProxy: ControlProxy, formService: string, formSubmissionQueryOptions: string) {
    this._controlProxy = controlProxy
    this._formService = formService
    this._formSubmissionQueryOptions = formSubmissionQueryOptions
  }

  /**
   * Retrieves the data of the most recent submission. If no previous
   * submission exists, undefined is returned.
   * @returns {Promise<ODataFormSubmissionMeta | undefined>}
   */
  // Note: as of 30-Mar-2024, unioning "ODataFormSubmissionMeta" with any other
  // (valid) type resulted in the in eslint error "'any' overrides all other
  // types in this union type".
  // eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents
  public async getPreviousSubmission(): Promise<ODataFormSubmissionMeta | undefined> {
    const oDataQueryResult = await this._controlProxy.read(this._formService, "Submissions", [], this._formSubmissionQueryOptions)
    if (oDataQueryResult && oDataQueryResult.getItem(0)) {
      const oDataFormSubmissionMeta = oDataQueryResult.getItem(0)
      if (this.isODataFormSubmissionMeta(oDataFormSubmissionMeta)) {
        return oDataFormSubmissionMeta
      }
      throw new Error("Invalid record returned from Submissions entity set")
    }
    return undefined
  }

  /**
   * If a previous form submission exists for the form in context, returns the
   * form data from the submission in the requested format. If a previous form
   * submission does not exist, undefined is returned.
   * @param {FormDataFormat} format the format of the returned form data
   *    (an object or a stringified object)
   * @returns {Promise<Record<string, unknown> | string | undefined>}
   */
  public async getFormDataFromPreviousSubmission(format: FormDataFormat): Promise<Record<string, unknown> | string | undefined> {
    const oDataFormSubmissionMeta = await this.getPreviousSubmission()
    if (oDataFormSubmissionMeta) {
      const formDataAsString = oDataFormSubmissionMeta.submission
      return format === FormDataFormat.string ? formDataAsString : JSON.parse(formDataAsString)
    }
    return undefined
  }

  /**
   * Returns true if the previous form submission is assigned to the current
   * user or is assigned to at least one group that the current user is a
   * member of. Otherwise, false is returned. If a previous submission does not
   * exist, an Error is thrown.
   * @param {FormUser} user the current user's information
   * @returns {Promise<boolean>}
   * @throws {Error} if a previous submission does not exist
   */
  public async isUserAssignedToPreviousSubmission(user: FormUser): Promise<boolean> {
    const oDataFormSubmissionMeta = await this.getPreviousSubmission()
    if (!oDataFormSubmissionMeta) {
      throw new Error("No previous submission exists")
    }
    // Is it unassigned?
    if (!oDataFormSubmissionMeta.assignedTo) {
      return false
    }
    // Is the user in the list of assigned users?
    const assignment: APIFormInstanceAssignment = JSON.parse(oDataFormSubmissionMeta.assignedTo)
    if (assignment.userIdList.includes(user.id)) {
      return true
    }
    // Are any of the assigned groups one that the user belongs to?
    return assignment.groupIdList.some(groupId => user.groupIds.includes(groupId))
  }

  /**
   * Typeguard function which validates that the "any" object returned by an
   * OData query is a valid "ODataFormSubmissionMeta" type object
   * @param maybe the object to validate
   * @returns {boolean}
   */
  private isODataFormSubmissionMeta(maybe: Record<string, string | number | undefined>): maybe is ODataFormSubmissionMeta {
    return (
      typeof maybe === "object" &&
      maybe !== null &&
      this.check(maybe, "id", "string", false) &&
      this.check(maybe, "version", "number", false) &&
      this.check(maybe, "baseVersion", "number", false) &&
      this.check(maybe, "organizationId", "string", false) &&
      this.check(maybe, "definitionId", "string", false) &&
      this.check(maybe, "definitionVersion", "number", false) &&
      this.check(maybe, "formType", "string", false) &&
      this.check(maybe, "assignedTo", "string", true) &&
      this.check(maybe, "assignedBy", "string", false) &&
      this.check(maybe, "assignedAt", "string", false) &&
      this.check(maybe, "submittedBy", "string", false) &&
      this.check(maybe, "submittedAt", "string", false) &&
      this.check(maybe, "createdBy", "string", false) &&
      this.check(maybe, "createdAt", "string", false) &&
      this.check(maybe, "status", "string", false) &&
      this.check(maybe, "headerInfo", "string", false) &&
      this.check(maybe, "responseData", "string", false) &&
      this.check(maybe, "backendUpdateList", "string", false) &&
      this.check(maybe, "transitionLogEntry", "string", true) &&
      this.check(maybe, "submission", "string", false)
    )
  }
  /**
   * Validates the an object contains the specified key, and that the key's
   * value exists (if not optional), and that the key's value if of the
   * specified type
   * @param {Record<string | number | undefined>} obj the object being validated
   * @param {string} key the object key being validated
   * @param {type} type the type the object key's value should be
   * @param {boolean} optional true if it is valid if the object key's value is
   *    undefined; false if the object key should hold a value
   * @returns {boolean}
   */
  private check(obj: Record<string, string | number | undefined>, key: string, type: type, optional: boolean): boolean {
    return obj.hasOwnProperty(key) && optional ? (obj[key] ? typeof obj[key] === type : true) : typeof obj[key] === type
  }
}
