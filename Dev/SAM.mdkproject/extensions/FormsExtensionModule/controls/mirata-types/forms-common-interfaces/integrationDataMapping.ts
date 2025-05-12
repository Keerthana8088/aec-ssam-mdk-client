/*!
 * Copyright 2021 Mirata Software
 */
import { FieldType } from "../forms-engine/field-types";
import { JsonConvertBase } from "./jsonConvertBase";
import { FormMeta } from "./formMeta";
import { FormMetaData } from "./formMetaData";
export declare const DefaultIntegrationMappingOptions: {
    MDK: string;
};
export interface IntegrationDataMappingData extends FormMetaData {
    group: string;
    integration: string;
    type: FieldType;
    definition: string;
}
export declare class IntegrationDataMapping extends FormMeta implements IntegrationDataMappingData {
    static deserialize(json: string | object): IntegrationDataMapping;
    /** Typename is used in dynamo, cloud-to-client, and other places to identify the type */
    static readonly typename = "Mapping";
    group: string;
    integration: string;
    type: FieldType;
    definition: string;
    /** Constructor
     * @param that A IntegrationDataMappingData
     *  to copy
     */
    constructor(that?: Partial<IntegrationDataMappingData> | undefined);
    getIntegrationDataMappingLite(): IntegrationDataMappingLite;
}
export interface IntegrationDataMappingLiteData {
    id: string;
    type: string;
    definition: string;
    updatedAt: number;
}
export declare class IntegrationDataMappingLite extends JsonConvertBase implements IntegrationDataMappingLiteData {
    static deserialize(json: string | object): IntegrationDataMappingLite;
    id: string;
    updatedAt: number;
    type: string;
    definition: string;
    /** Constructor
     * @param that A IntegrationDataMappingLiteData
     *  to copy
     */
    constructor(that?: Partial<IntegrationDataMappingLiteData> | Partial<IntegrationDataMappingData> | undefined);
}
