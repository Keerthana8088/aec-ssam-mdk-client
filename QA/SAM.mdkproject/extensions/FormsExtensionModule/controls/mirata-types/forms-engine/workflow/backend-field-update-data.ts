/*!
 * Copyright 2023 Mirata Software
 */
export interface BackendFieldUpdateData {
    readonly key: string;
    readonly value: unknown;
}
export type APIBackendUpdateList = Array<BackendFieldUpdateData>;
