/*!
 * Copyright 2023 Mirata Software
 */
export interface FormMetaData {
    /** UniqueID of workflow */
    id: string;
    /** Organization that owns this flow */
    organizationId: string;
    /** Human readable name */
    name: string;
    /** Description */
    description?: string;
    /** Status */
    status: boolean;
    /** User that made this version */
    updatedBy: string;
    /** When this version was made */
    updatedAt: number;
}
export interface FormMetaVersionedData extends FormMetaData {
    version: number;
    published: boolean;
}
