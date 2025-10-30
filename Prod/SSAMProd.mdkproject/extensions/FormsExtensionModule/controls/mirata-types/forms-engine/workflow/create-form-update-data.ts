/*!
 * Copyright 2023 Mirata Software
 */
import { TransitionUpdateTypes } from "./transition-update-types";
import { BackendFieldUpdateData } from "./backend-field-update-data";
export interface CreateFormUpdateData {
    readonly type: TransitionUpdateTypes.CreateForm;
    readonly formId: string;
    readonly transitionName: string | undefined;
    readonly localAction: boolean;
    readonly fields: Array<BackendFieldUpdateData>;
}
