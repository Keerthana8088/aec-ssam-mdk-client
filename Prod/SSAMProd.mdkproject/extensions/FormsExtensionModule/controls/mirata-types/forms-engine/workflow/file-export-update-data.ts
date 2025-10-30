/*!
 * Copyright 2023 Mirata Software
 */
import { TransitionWithFieldsUpdate } from "./transition-with-fields-update";
export enum FileExportFormat {
    json = "json",
    xml = "xml"
}
export interface FileExportUpdateData extends TransitionWithFieldsUpdate {
    readonly fileName: string;
    readonly format: FileExportFormat;
    readonly includeForm: boolean;
    readonly includeTransition: boolean;
}
