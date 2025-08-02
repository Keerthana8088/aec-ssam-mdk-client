/*!
 * Copyright 2025 Mirata Software
 */
import { IContext } from "mdk-core/context/IContext"
import { CustomSchema as DataTableSchema, CustomSchemaProps } from "./mirata-types/forms-common-interfaces/formDataTableSchema"

export class FormDataTables {
  private _context: IContext
  private _formService: string

  /**
   * Class constructor
   * @param controlProxy provides MDK application access to a control, and
   *   provides a control with access to an MDK context; extends the ClientAPI
   *   class which implements the IClientAPI interface
   * @param formService the reference to the Mirata service that provides an
   *   OData-based data interface to the the cloud-based Mirata API
   */
  constructor(context: IContext, formService: string) {
    this._context = context
    this._formService = formService
  }

  /**
   * Returns all values from a specified column in a data table.
   * @param dataTableName the name of the data table to query
   * @param columnName the name of the column to retrieve values from
   * @param [required=false] if true, throws an error when the data table is not found;
   *   if false, returns an empty array when the data table is not found
   * @returns Promise that resolves to an array of column values
   * @throws Error if unable to retrieve values or if the required table is not found
   */
  public async columnValues(dataTableName: string, columnName: string, required = false): Promise<Array<unknown>> {
    try {
      const columnValues: Array<unknown> = []
      let filter = `$filter=name eq '${dataTableName}'`
      let result = await this._context.clientAPI.read(this._formService, "DataTableMasters", ["id"], filter)
      if (!result || result.length === 0) {
        // Unable to find the data table master entry by name
        if (required) {
          throw new Error(`Data Table '${dataTableName}' was not found.`)
        }
        return columnValues
      }
      const dataTableId = result.getItem(0).id
      filter = `$filter=dataTableId eq '${dataTableId}'`
      result = await this._context.clientAPI.read(this._formService, "DataTableData", ["value"], filter)
      if (!result || result.length === 0) {
        // The table exists but has no data
        return columnValues
      }
      for (let i = 0; i < result.length; i++) {
        const row = JSON.parse(result.getItem(i).value)
        columnValues.push(row[columnName])
      }
      return columnValues
    } catch (error) {
      throw new Error(`Failed to retrieve values from column '${columnName}' in data table '${dataTableName}': ${error.message}`)
    }
  }

  /**
   * Returns a row from a data table where the specified column matches the given value.
   * The provided column name and value are assumed to return a single row. However, if
   * this is not the case, the first matching row is returned. The column name is case-
   * sensitive and is not validated for existence in the data table. An invalid column
   * name will result in undefined being returned.
   * @param dataTableName the name of the data table to query
   * @param columnName the name of the column to match against
   * @param value the value to match in the specified column
   * @returns Promise that resolves to the matching row data or undefined if not found
   * @throws Error if the data table is not found
   */
  public async dataTableRowByColumnValue(dataTableName: string, columnName: string, value: unknown): Promise<Record<string, unknown> | undefined> {
    try {
      let filter = `$filter=name eq '${dataTableName}'`
      let result = await this._context.clientAPI.read(this._formService, "DataTableMasters", ["id"], filter)

      if (!result || result.length === 0) {
        // Unable to find the data table master entry by name
        throw new Error(`Data Table '${dataTableName}' was not found.`)
      }

      const dataTableId = result.getItem(0).id
      filter = `$filter=dataTableId eq '${dataTableId}'`
      result = await this._context.clientAPI.read(this._formService, "DataTableData", ["key", "value"], filter)

      if (!result || result.length === 0) {
        // The table exists but has no data
        return undefined
      }

      for (let i = 0; i < result.length; i++) {
        const row = JSON.parse(result.getItem(i).value)
        if (row[columnName] === value) {
          // Add the Data Table's "Record Key" value to the row data returned
          // using the "Key" property.
          row.Key = result.getItem(i).key
          return row
        }
      }

      return undefined
    } catch (error) {
      const valueAsString = String(value)
      throw new Error(`Failed to retrieve row from data table '${dataTableName}' where ${columnName} = ${valueAsString}: ${error.message}`)
    }
  }

  /**
   * Retrieves the JSON schema definition for a data table.
   * @param dataTableName The name of the data table to get the schema for
   * @returns Promise that resolves to the data table's schema definition
   * @throws Error if the data table is not found or has an invalid schema format
   */
  public async dataTableSchema(dataTableName: string): Promise<DataTableSchema> {
    try {
      const filter = `$filter=name eq '${dataTableName}'`
      const result = await this._context.clientAPI.read(this._formService, "DataTableMasters", ["valueFieldJSONSchema"], filter)
      if (!result || result.length === 0) {
        throw new Error(`Data Table '${dataTableName}' was not found.`)
      }
      const schema = JSON.parse(result.getItem(0).valueFieldJSONSchema)
      if (!this.isDataTableSchema(schema)) {
        throw new Error(`Invalid data table schema format for data table '${dataTableName}'`)
      }
      return schema
    } catch (error) {
      throw new Error(`Failed to retrieve data table schema for data table '${dataTableName}': ${error.message}`)
    }
  }

  /**
   * Type guard function to check if a value meets the DataTableSchema
   * (aka CustomSchema) interface.
   * @param value The value to check
   * @returns True if the value meets the DataTableSchema interface; otherwise,
   *   false.
   */
  private isDataTableSchema(value: unknown): value is DataTableSchema {
    if (!value || typeof value !== "object") return false

    const schema = value as Record<string, unknown>

    // Check optional title
    if (schema.title !== undefined && typeof schema.title !== "string") return false

    // Check optional type
    if (schema.type !== undefined && typeof schema.type !== "string") return false

    // Check optional required array
    if (schema.required !== undefined) {
      if (!Array.isArray(schema.required)) return false
      if (!schema.required.every(item => typeof item === "string")) return false
    }

    // Check optional properties object
    if (schema.properties !== undefined) {
      if (typeof schema.properties !== "object" || schema.properties === null) return false

      // Validate each property conforms to CustomSchemaProps
      const props = schema.properties as Record<string, unknown>
      for (const prop of Object.values(props)) {
        if (!this.isCustomSchemaProps(prop)) return false
      }
    }

    return true
  }

  /**
   * Type guard function to check if a value meets the CustomSchemaProps
   * interface.
   * @param value The value to check
   * @returns True if the value meets the CustomSchemaProps interface; otherwise,
   *   false.
   */
  private isCustomSchemaProps(value: unknown): value is CustomSchemaProps {
    if (!value || typeof value !== "object") return false

    const prop = value as Record<string, unknown>

    // Check required type property
    if (typeof prop.type !== "string") return false

    // Check optional description
    if (prop.description !== undefined && typeof prop.description !== "string") return false

    // Check optional required
    if (prop.required !== undefined && typeof prop.required !== "boolean") return false

    // Check optional title
    if (prop.title !== undefined && typeof prop.title !== "string") return false

    // Check optional items
    if (prop.items !== undefined && (typeof prop.items !== "object" || prop.items === null)) return false

    // Check optional properties
    if (prop.properties !== undefined) {
      if (typeof prop.properties !== "object" || prop.properties === null) return false

      // Recursively validate nested properties
      const props = prop.properties as Record<string, unknown>
      for (const nestedProp of Object.values(props)) {
        if (!this.isCustomSchemaProps(nestedProp)) return false
      }
    }

    return true
  }

  /**
   * Retrieves all rows from a specified data table with optional sorting.
   * @param dataTableName The name of the data table to retrieve rows from
   * @param sortColumn Optional column name to sort the results by
   * @param sortAscending Optional boolean to determine sort direction (default: true)
   * @returns Promise that resolves to an array of row data
   * @throws Error if the data table is not found or if there's an error retrieving the data
   */
  public async getAllDataTableRows(dataTableName: string, sortColumn?: string, sortAscending = true): Promise<Array<Record<string, unknown>>> {
    try {
      let filter = `$filter=name eq '${dataTableName}'`
      let result = await this._context.clientAPI.read(this._formService, "DataTableMasters", ["id"], filter)

      if (!result || result.length === 0) {
        throw new Error(`Data Table '${dataTableName}' was not found.`)
      }

      const dataTableId = result.getItem(0).id
      filter = `$filter=dataTableId eq '${dataTableId}'`
      result = await this._context.clientAPI.read(this._formService, "DataTableData", ["key", "value"], filter)

      if (!result || result.length === 0) {
        return []
      }

      const rows = Array.from({ length: result.length }, (_, i) => {
        const row = JSON.parse(result.getItem(i).value)
        row.Key = result.getItem(i).key
        return row
      })

      if (sortColumn) {
        rows.sort((a, b) => {
          const valueA = a[sortColumn]
          const valueB = b[sortColumn]

          if (valueA === valueB) return 0
          if (valueA === undefined) return sortAscending ? 1 : -1
          if (valueB === undefined) return sortAscending ? -1 : 1

          const comparison = valueA < valueB ? -1 : 1
          return sortAscending ? comparison : -comparison
        })
      }

      return rows
    } catch (error) {
      throw new Error(`Failed to retrieve rows from data table '${dataTableName}': ${error.message}`)
    }
  }
}
