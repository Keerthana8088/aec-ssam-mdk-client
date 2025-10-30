/*!
 *
 * Copyright 2022 Mirata Software LLC LLC
 */
import { AssignmentChange } from "../assignment-change";
import { TransitionWithFieldsUpdate } from "./transition-with-fields-update";
import { CreateFormUpdateData } from "./create-form-update-data";
import { FileExportUpdateData } from "./file-export-update-data";
import { UpdateOtherFormUpdateData } from "./update-other-form-update-data";
import { EmbeddedIntegrationEventData } from "./embedded-integration-event-data";
export type BackendUpdateData = TransitionWithFieldsUpdate | CreateFormUpdateData | FileExportUpdateData | UpdateOtherFormUpdateData | EmbeddedIntegrationEventData;
export interface TransitionLogEntry {
    readonly name: string;
    readonly timestamp: number;
    readonly userId: string;
    readonly fields: object;
    readonly assignment: AssignmentChange | undefined;
    readonly backendUpdates: Array<BackendUpdateData>;
}
