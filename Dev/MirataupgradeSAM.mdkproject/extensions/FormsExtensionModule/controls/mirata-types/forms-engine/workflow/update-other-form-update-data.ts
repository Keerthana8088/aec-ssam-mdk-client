/*!
 * Copyright 2023 Mirata Software
 */
import { TransitionUpdateTypes } from "./transition-update-types";
import { BackendFieldUpdateData } from "./backend-field-update-data";
export enum UpdateOtherFormExpectedMatches {
    ZeroOrOne = "zero-or-one",
    ExactlyOne = "one",
    OneOrMore = "one-or-more",
    ZeroOrMore = "zero-or-more"
}
export interface UpdateOtherFormUpdateData {
    readonly type: TransitionUpdateTypes.UpdateOtherForm;
    readonly formId: string;
    readonly queryId: string;
    readonly transitionName: string;
    readonly localAction: boolean;
    readonly expectedMatches: UpdateOtherFormExpectedMatches;
    readonly fields: Array<BackendFieldUpdateData>;
}
