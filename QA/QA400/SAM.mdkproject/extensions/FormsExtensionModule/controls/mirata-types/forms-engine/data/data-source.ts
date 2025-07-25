/*!
 * Copyright 2022 Mirata Software LLC
 */
export interface DataTable<DataType> {
    name: string;
    items: Record<string, DataType>;
}
export interface DataTableMapping {
    display: string;
    return: string;
}
export interface InlineHierachicalData {
    key: string;
    parentKey: string;
    value: string;
}
export type GroupFieldData = Record<string, unknown>;
export interface DataSource<DataType> {
    entries(): Array<Array<string | DataType>>;
    selectionKeys(): Array<string>;
    valueFor(key: string | undefined): DataType | undefined;
    selectionFor(value: DataType | undefined): string | undefined;
}
export interface DataTableSelection<DataType> {
    table: string;
    value: DataType | undefined;
}
export type SelectionCallback<DataType> = (selection: DataType | undefined) => void;
export interface DataTableEntryFromEngineContainer {
    key: string;
    value: Record<string, unknown>;
}
export declare function isDataTableEntryFromEngineContainer(unk: unknown): unk is DataTableEntryFromEngineContainer;
export interface DataTableFromEngineContainer {
    name: string;
    items: Array<DataTableEntryFromEngineContainer>;
}
