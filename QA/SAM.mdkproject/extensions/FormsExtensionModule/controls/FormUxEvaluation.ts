/*!
 * Copyright 2025 Mirata Software
 */
import { Context } from "mdk-core/context/Context"
import { IContext } from "mdk-core/context/IContext"
import { FormDataMapping } from "./FormDataMapping"
import { FormDataTables } from "./FormDataTables"
import { UxConfigurationData, UxEvalQualifiers, UxEvalResult, UxEvalValues, UxEvalValueParameters } from "./types"

export class FormUxEvaluation {
  private _context: IContext
  private _dataTables: FormDataTables
  private _dataMapping: FormDataMapping
  private _evalIntgActions: Array<string> | null
  private _formIdPrefix: string
  private _formService: string
  private _intgActionIdPrefix: string
  private _intDataMappingPrefix: string
  private _uxConfigDt: string

  /**
   * Class constructor
   * @param controlProxy provides MDK application access to a control, and
   *   provides a control with access to an MDK context; extends the ClientAPI
   *   class which implements the IClientAPI interface
   * @param formService the reference to the Mirata service that provides an
   *   OData-based data interface to the the cloud-based Mirata API
   * @param organizationId the organization ID of the Mirata organization
   */
  constructor(context: IContext, formService: string, organizationId: string) {
    if (!context) {
      throw new Error("context is required")
    }
    if (!formService?.trim()) {
      throw new Error("formService is required and cannot be empty")
    }
    if (!organizationId?.trim()) {
      throw new Error("organizationId is required and cannot be empty")
    }
    this._context = context
    this._dataTables = new FormDataTables(context, formService)
    this._dataMapping = new FormDataMapping(context, formService)
    this._evalIntgActions = null
    this._formService = formService
    // The prefix that every Integration Action ID starts with
    this._intgActionIdPrefix = `${organizationId}.integration-action.`
    // The prefix that every Integration Action ID starts with
    this._intDataMappingPrefix = `${organizationId}.integration-data-mapping.`
    // The prefix that every Form ID starts with
    this._formIdPrefix = `${organizationId}.form.`
    // The data table that contains the UX configuration data for each supported
    // SSAM business object
    this._uxConfigDt = "SSAM UX Configuration"
  }

  /**
   * Determines if the given Integration Action is a UX Evaluation Integration Action.
   * @param intgActionId The integration action ID to check
   * @returns Promise that resolves to true if the Integration Action is a UX
   *   Evaluation Integration Action, false otherwise
   * @throws Error if the integration action ID is not provided or is empty
   */
  public async isEvaluationIntegrationAction(intgActionId: string): Promise<boolean> {
    if (!intgActionId?.trim()) {
      throw new Error("Integration Action ID is required and cannot be empty")
    }
    const normalizedIntgActionId = this.normalizeIntegrationActionId(intgActionId)
    // Cache the list of normalized IDs of all currently defined UX form evaluation
    // integration actions.
    if (!this._evalIntgActions) {
      this._evalIntgActions = (await this._dataTables.columnValues(this._uxConfigDt, "Evaluation")) as Array<string>
      this._evalIntgActions = this._evalIntgActions.map(action => this.normalizeIntegrationActionId(action))
    }
    return this._evalIntgActions.includes(normalizedIntgActionId)
  }

  /**
   * Performs a UX form evaluation. The Integration Action ID passed
   * is used to retrieve the UX configuration data.
   * @param intgActionId The integration action ID to evaluate
   * @returns Promise that resolves to the result of the UX evaluation
   * @throws Error if the integration action ID is not provided or is empty
   */
  public async performUxEvaluation(intgActionId: string): Promise<UxEvalResult> {
    if (!intgActionId?.trim()) {
      throw new Error("intgActionId is required and cannot be empty")
    }
    // Get the UX configuration data based on the Integration Action ID
    const uxConfigurationData = await this.getUxConfigurationData(intgActionId)
    // Construct the name of the UX evaluation data table based on the target
    // business object
    const uxEvalDataTable = `SSAM UX ${uxConfigurationData.Key}`
    // Get the ID of the Data Mapping definition that will generate the context
    // binding object used for UX evaluations and eventually by the UX form
    // displayed, and resolve the data mapping to the actual binding object.
    const bindingObj = await this._dataMapping.getDataMappingValue(this.normalizeDataMappingId(uxConfigurationData.Binding))
    // Create a new Context object using the binding object and the element
    // from the original context
    const context = new Context(bindingObj, this._context.element)
    // Get the UX evaluation values for the given business object
    const uxEvalValues = await this.getUxEvalValues(uxEvalDataTable, context)
    // Get the UX evaluation qualifiers for the given business object
    const uxEvalQualifiers = await this.getUxEvalQualifiers(uxEvalDataTable)
    // Match the UX evaluation values to the UX evaluation qualifiers to
    // determine the form ID of the UX form to display
    let formId = this.matchUxEvalQualifier(uxEvalValues, uxEvalQualifiers)
    if (!formId) {
      formId = uxConfigurationData.Default
    }
    return {
      formId: this.normalizeFormId(formId),
      eieId: this.normalizeIntegrationActionId(uxConfigurationData.Display),
      context
    }
  }

  /**
   * Retrieves UX configuration data for a given business object based on the
   * provided integration action ID. The integration action ID can be provided
   * with or without the organization prefix.
   * @param intgActionId The integration action ID to look up configuration data for
   * @returns Promise that resolves to the UX configuration data for the integration action
   * @throws Error if no matching configuration is found or if the data format is invalid
   */
  private async getUxConfigurationData(intgActionId: string): Promise<UxConfigurationData> {
    // The integration action ID passed in may or may not have the prefix
    // containing the organization ID and Mirata object type.

    // Normalize the integration action ID by ensuring it has the needed prefix
    const normalizedId = this.normalizeIntegrationActionId(intgActionId)
    // First try with the normalized ID
    let uxDataTableRow = await this._dataTables.dataTableRowByColumnValue(this._uxConfigDt, "Evaluation", normalizedId)
    // If not found, try with the ID without the prefix
    if (!uxDataTableRow) {
      const idWithoutPrefix = normalizedId.substring(this._intgActionIdPrefix.length)
      uxDataTableRow = await this._dataTables.dataTableRowByColumnValue(this._uxConfigDt, "Evaluation", idWithoutPrefix)
    }
    // If not found again, throw an error
    if (!uxDataTableRow) {
      throw new Error(`'${this._uxConfigDt}' data table row with Evaluation Integration Action ID '${intgActionId}' was not found.`)
    }
    // Validate the row has required UxConfigurationData properties
    if (!this.isUxConfigurationData(uxDataTableRow)) {
      throw new Error(`Invalid UX Configuration data format for Integration Action ID '${intgActionId}'`)
    }
    return uxDataTableRow as unknown as UxConfigurationData
  }

  /**
   * Retrieves an array of UX evaluation value objects for the given UX business object.
   * Each value object contains:
   * - column: The UX evaluation data table column name (that is the
   *     predicate of an Integration Data Mapping ID)
   * - idm: The normalized Integration Data Mapping ID
   * - value: Initially set to null, to be populated during evaluation
   * The column names are derived from the schema of the target UX evaluation
   * data table, excluding the standard "Order" and "Form" columns.
   * @param uxEvalDt The UX evaluation data table name
   * @returns Promise that resolves to an array of UX evaluation parameters
   * @throws Error if unable to retrieve or process the data table schema
   */
  private async getUxEvalValues(uxEvalDt: string, context: IContext): Promise<UxEvalValues> {
    const schema = await this._dataTables.dataTableSchema(uxEvalDt)
    const keys = Object.keys(schema.properties).filter(key => !["Form", "Order"].includes(key))
    const uxEvalValueParameters: Array<UxEvalValueParameters> = keys.map(key => ({
      column: key,
      idm: this.normalizeDataMappingId(key),
      value: null
    }))

    const dataMapping = new FormDataMapping(context, this._formService)
    for (const parameter of uxEvalValueParameters) {
      parameter.value = String(await dataMapping.getDataMappingValue(parameter.idm))
    }
    return uxEvalValueParameters.reduce((acc: UxEvalValues, param) => {
      if (param.value !== null) {
        acc[param.column] = param.value
      }
      return acc
    }, {})
  }

  /**
   * Retrieves and transforms data table rows into an array of UxEvalQualifiers objects,
   * sorted by the "Order" column.
   * @param uxEvalDt The name of the UX evaluation data table to process
   * @returns Promise that resolves to an array of UxEvalQualifiers objects
   * @throws Error if unable to retrieve or process the data table
   */
  private async getUxEvalQualifiers(uxEvalDt: string): Promise<Array<UxEvalQualifiers>> {
    // Get the schema and filter out "Form" and "Order" columns
    const schema = await this._dataTables.dataTableSchema(uxEvalDt)
    const columnNames = Object.keys(schema.properties).filter(key => !["Form", "Order"].includes(key))

    // Get all rows from the UX Evaluation data table for the business object
    // sorted by the "Order" column
    const rows = await this._dataTables.getAllDataTableRows(uxEvalDt, "Order")

    // Transform rows into UxEvalQualifiers objects
    return rows.map(row => {
      const evalQualifiers: UxEvalQualifiers = {
        form: String(row.Form || "")
      }
      // Add remaining columns
      columnNames.forEach(column => {
        evalQualifiers[column] = row[column] !== undefined ? String(row[column]) : null
      })
      return evalQualifiers
    })
  }

  /**
   * Matches the UX evaluation values to the UX evaluation qualifiers to
   * determine the form ID of the UX form to display.
   * @param uxEvalValues The UX evaluation values
   * @param uxEvalQualifiers The UX evaluation qualifiers
   * @returns The form ID of the UX form to display
   */
  private matchUxEvalQualifier(uxEvalValues: UxEvalValues, uxEvalQualifiers: Array<UxEvalQualifiers>): string | null {
    for (const qualifier of uxEvalQualifiers) {
      let isMatch = true
      for (const [key, value] of Object.entries(uxEvalValues)) {
        // The UxEvalValues object should never have a 'form' key,
        // but if it does, skip it
        if (key === "form") continue

        // Check if the qualifier has the corresponding key
        if (!(key in qualifier)) {
          isMatch = false
          break
        }

        // Check if the qualifier's value matches the corresponding key's value
        // Special case: '~' matches any value
        if (qualifier[key] !== "~" && qualifier[key] !== value) {
          isMatch = false
          break
        }
      }

      if (isMatch) {
        return qualifier.form
      }
    }
    return null
  }

  /**
   * Type guard function that checks if a record contains all required UX Configuration properties.
   * Used to validate that a data table row conforms to the UxConfigurationData interface.
   * The required properties are: Binding, Default, Display, Evaluation, Initial, and Key.
   * Each property must be a string value.
   * @param data The record to check
   * @returns Type predicate indicating if data is UxConfigurationData
   */
  private isUxConfigurationData(data: Record<string, unknown>): data is Record<string, unknown> & UxConfigurationData {
    return (
      typeof data.Binding === "string" &&
      typeof data.Default === "string" &&
      typeof data.Display === "string" &&
      typeof data.Evaluation === "string" &&
      typeof data.Initial === "string" &&
      typeof data.Key === "string"
    )
  }

  /**
   * Normalizes an Integration Data Mapping ID by ensuring it has the correct prefix.
   * If the ID already starts with the prefix, returns it unchanged.
   * Otherwise, prepends the prefix to the ID.
   * @param dataMappingId The Integration Data Mapping ID to normalize
   * @returns The normalized Integration Data Mapping ID with prefix
   */
  private normalizeDataMappingId(dataMappingId: string): string {
    return dataMappingId.startsWith(this._intDataMappingPrefix) ? dataMappingId : `${this._intDataMappingPrefix}${dataMappingId}`
  }

  /**
   * Normalizes an Integration Action ID by ensuring it has the correct prefix.
   * If the ID already starts with the prefix, returns it unchanged.
   * Otherwise, prepends the prefix to the ID.
   * @param intgActionId The Integration Action ID to normalize
   * @returns The normalized Integration Action ID with prefix
   */
  private normalizeIntegrationActionId(intgActionId: string): string {
    return intgActionId.startsWith(this._intgActionIdPrefix) ? intgActionId : `${this._intgActionIdPrefix}${intgActionId}`
  }

  /**
   * Normalizes a form ID by ensuring it has the correct prefix.
   * If the ID already starts with the prefix, returns it unchanged.
   * Otherwise, prepends the prefix to the ID.
   * @param formId The form ID to normalize
   * @returns The normalized form ID with prefix
   */
  private normalizeFormId(formId: string): string {
    return formId.startsWith(this._formIdPrefix) ? formId : `${this._formIdPrefix}${formId}`
  }
}
