/*!
 * Copyright 2025 Mirata Software LLC
 */
import { FieldType } from "../forms-engine/field-types";
export interface CustomSchemaProps {
    type: FieldType;
    description?: string;
    required?: boolean;
    items?: {
        [key: string]: number | string | boolean | object;
    };
}
export interface CustomSchema {
    $schema?: string;
    title?: string;
    type?: string;
    required?: Array<string>;
    properties?: {
        [key: string]: CustomSchemaProps;
    };
}
