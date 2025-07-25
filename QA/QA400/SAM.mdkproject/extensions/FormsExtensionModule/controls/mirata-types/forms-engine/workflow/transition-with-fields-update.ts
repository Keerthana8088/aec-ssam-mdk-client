/*!
 * Copyright 2023 Mirata Software
 */
import { BackendFieldUpdateData } from "./backend-field-update-data";
import { TransitionUpdateTypes } from "./transition-update-types";
export interface TransitionWithFieldsUpdate {
    readonly type: TransitionUpdateTypes;
    readonly updateName: string;
    readonly fields: Array<BackendFieldUpdateData>;
}
