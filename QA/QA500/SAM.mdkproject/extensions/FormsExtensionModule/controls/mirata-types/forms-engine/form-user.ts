/*!
 * Copyright 2023 Mirata Software
 */
export interface FormUser {
    id: string;
    firstName: string;
    lastName: string;
    emailAddress: string;
    nickName: string;
    groupIds: Array<string>;
    externalSystemUserId1: string;
    externalSystemUserId2: string;
    externalSystemUserId3: string;
}
export declare function getUserDescription(user: FormUser): string;
