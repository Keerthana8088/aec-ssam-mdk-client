/*!
 *
 * Copyright 2022 Mirata Software LLC LLC
 */
export interface AssigmentChangeSet {
    users: {
        set: Array<string>;
    };
    groups: {
        set: Array<string>;
    };
}
export interface AssignmentChangeAddRemove {
    users: {
        add: Array<string>;
        remove: Array<string>;
    };
    groups: {
        add: Array<string>;
        remove: Array<string>;
    };
}
export type AssignmentChange = AssigmentChangeSet | AssignmentChangeAddRemove;
