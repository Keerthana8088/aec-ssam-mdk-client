/*!
 * Copyright 2022 Mirata Software LLC
 */
export enum FieldType {
    Array = "array",
    Boolean = "boolean",
    DateTime = "datetime",
    Decimal = "decimal",
    Duration = "duration",
    Group = "group",
    GroupId = "groupid",
    Image = "image",
    Integer = "integer",
    Location = "location",
    String = "string",
    UserId = "userid"
}
export type ScalarFieldType = Exclude<FieldType, FieldType.Array | FieldType.Group | FieldType.Image>;
