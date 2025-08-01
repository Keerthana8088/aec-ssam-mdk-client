/*!
 * Copyright 2021 Mirata Software
 */
import { JsonConvertBase } from "./jsonConvertBase";
import { FormMetaData, FormMetaVersionedData } from "./formMetaData";
/** typeList-safe serializable version */
export declare class FormMeta extends JsonConvertBase implements FormMetaData {
    static deserialize(json: string | object): FormMeta;
    static isThisType(unknown: unknown): unknown is FormMeta;
    static fromAny(unknown: unknown): FormMeta;
    id: string;
    organizationId: string;
    name: string;
    description?: string;
    status: boolean;
    updatedBy: string;
    updatedAt: number;
    constructor(that?: Partial<FormMetaData> | undefined);
    getMetaData(): FormMetaData;
}
export interface FormMetaVersionedDataExtended {
    version: number;
    published: boolean;
}
/** typeList-safe serializable version */
export declare class FormMetaVersioned extends FormMeta implements FormMetaVersionedDataExtended {
    static deserialize(json: string | object): FormMetaVersioned;
    static isThisType(unknown: unknown): unknown is FormMetaVersioned;
    static fromAny(unknown: unknown): FormMetaVersioned;
    version: number;
    published: boolean;
    constructor(that?: Partial<FormMetaVersionedData> | undefined);
    getMetaData(): FormMetaVersionedData;
}
