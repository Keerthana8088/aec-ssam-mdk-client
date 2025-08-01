/*!
 * Copyright 2021 Mirata Software
 */
import { JsonConvert } from "json2typescript";
import pako from "pako";
export declare class JsonConvertBase {
    static getJsonConverter(): JsonConvert;
    static serialize(instance: object): object;
    serialize(): any;
    static serializeAndZip(instance: object): string;
    static unzip(zipped: pako.Data): string;
    static zip(unzipped: string): string;
    static parse(json: string | object): object;
    constructor();
}
