/*!
 * Copyright 2023 Mirata Software
 */
// eslint-disable-next-line import/no-unresolved
import { EventHandler } from "mdk-core/EventHandler"
import { IContext } from "mdk-core/context/IContext"
import { MDKPage } from "mdk-core/pages/MDKPage"
import { PropertyTypeChecker } from "mdk-core/utils/PropertyTypeChecker"
import { ValueResolver } from "mdk-core/utils/ValueResolver"
import { DataMappingDefinition } from "./types"
import { IntegrationDataMappingLiteData } from "./mirata-types/forms-common-interfaces/integrationDataMapping"

export class FormDataMapping {
  private _context: IContext
  private _formService: string

  constructor(context: IContext, formService: string) {
    this._context = context
    this._formService = formService
  }

  /**
   * Retrieves a Data Mapping definition by its IDand resolves it to a value.
   *
   * @param {string} id - The ID of the data mapping to retrieve
   * @returns {Promise<unknown>} A promise that resolves to the mapped value
   * @throws {Error} If the data mapping definition is not found or cannot be resolved
   */
  public async getDataMappingValue(id: string): Promise<unknown> {
    // Get the Data Mapping definition
    const idm = await this.getIntegratedDataMapping(id)
    if (!idm) {
      // D'oh!
      throw new Error(`Data Mapping defintion with ID '${id}' was not found`)
    }

    // Attempt to resolve the Data Mapping definition to a value
    let value: unknown
    try {
      value = await this.resolveDataMappingValue(JSON.parse(idm.definition))
    } catch (error) {
      // D'oh dos!
      throw new Error(`Unable to resolve Integration Data Mapping definition to a value; ID: '${id}'; error: ${error.message}`)
    }
    // Success!
    return value
  }

  /**
   * Get the mapping for the ID passed in
   * The definition in the mapping tells MDk how to get the data
   * @param id The ID of the mapping to look for
   * @returns The mapping data, or undefined if not found
   */
  private async getIntegratedDataMapping(id: string): Promise<IntegrationDataMappingLiteData | undefined> {
    const definitionQueryResult = await this._context.clientAPI.read(this._formService, "Mappings", [], `$filter=id eq '${id}'`)
    // There should be one and only one match
    if (definitionQueryResult?.length === 1) {
      return definitionQueryResult.getItem(0)
    } else {
      // Return undefined if the requested mapping definition does not exist
      return undefined
    }
  }

  /**
   * Resolves the MDK application data reference for an Integration Data Mapping
   * definition
   * @param {object} definition the object that defines
   *    the source of data in the MDK application to be mapped to the target
   *    form field
   */
  private async resolveDataMappingValue(definition: DataMappingDefinition): Promise<unknown> {
    // Get the integration data reference
    const idr = definition["integration-data"]
    if (
      !(
        PropertyTypeChecker.isRule(idr) ||
        PropertyTypeChecker.isTargetPath(idr) ||
        PropertyTypeChecker.isDynamicTargetPath(idr) ||
        PropertyTypeChecker.isBinding(idr)
      )
    ) {
      throw new Error("Integration data mapping reference must be a Rule path, a target path or a context binding")
    }

    // By default, use the context passed to the Mirata MDK extesion control
    let context = this._context

    // If the definition specifies to use a specific data context, it first needs to be resolved
    if (definition.context) {
      if (!definition.context.startsWith("#Page:") || definition.context.split("#").length > 2) {
        // An MDK Page "targetpath" reference must begin with "#Page:" and must not reference
        // a control on the page (e.g.- #Page:SomePageName/#Control:SomeControlName")
        throw new Error("An Integration Data Mapping 'context' must be a valid MDK Page 'target path' reference")
      }
      const mdkPage: MDKPage = this._context.clientAPI.evaluateTargetPath(definition.context)
      if (!mdkPage || !(mdkPage instanceof MDKPage)) {
        // If the MDK Page target path did not return a page reference, then throw an error.  The
        // implementer has effectively stated that the context associated with the specified MDK
        // Page is required to resolve the integration data reference, but the specified MDK Page
        // is not on the active page stack.  This is an error that can only be detected at runtime.
        throw new Error(`Integration data mapping context reference '${definition.context}' did not resolve to an active MDK Page`)
      }
      context = mdkPage.context
    }

    let value: unknown
    // ValueResolver.resolveValue() catches any exception thrown during processing and returns empty
    // string as the resolved value. As a result of this, if the integration reference is a rule, and
    // the rule incurs a runtime exception, no error information can be returned via the Mirata error
    // reporting facility. So execute rule references using the EventHandler class's executeActionOrRule()
    // function that does not catch exceptions and is what is used by the ValueResolver class's
    // resolveValue() function to resolve rule references.
    if (PropertyTypeChecker.isRule(idr)) {
      value = await new EventHandler().executeActionOrRule(idr, context)
    } else {
      value = await ValueResolver.resolveValue(idr, context)
    }

    if (definition.format) {
      return this.performDurationConversion(value, definition.format)
    } else {
      return value
    }
  }

  /**
   * Convert the MDK duration value from the specified unit of measure (either
   * hours or minutes) to milliseconds
   * @param duration the MDK duration value
   * @param unit the unit of measure
   */
  private performDurationConversion(duration: unknown, unit: string): number {
    let convertedDuration: number
    switch (unit.toUpperCase()) {
      case "M":
      case "MIN":
        convertedDuration = Number(duration) * 60000
        break
      case "H":
      case "HOUR":
        convertedDuration = Number(duration) * 3600000
        break
      default:
        convertedDuration = Number(duration)
    }
    // Round the duration value to the nearest integer
    return Math.round(convertedDuration)
  }
}
