/*!
 * Copyright 2023 Mirata Software
 */
export declare class InvalidDataMappingRequest extends Error {
    readonly type: string;
    readonly id: string;
    readonly integration: string;
    constructor(type: string, id: string, integration: string);
    get message(): string;
}
