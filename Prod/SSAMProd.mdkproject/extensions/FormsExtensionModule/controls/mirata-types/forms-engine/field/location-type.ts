/*!
 * Copyright 2022 Mirata Software LLC
 */
export interface LocationType {
    latitude: number | undefined;
    longitude: number | undefined;
}
export enum LocationEnum {
    Latitude = "latitude",
    Longitude = "longitude"
}
export interface LocationRange {
    latitude: Record<"min" | "max", number>;
    longitude: Record<"min" | "max", number>;
}
export enum LocationDetectionEnum {
    MaximumAge = "maximumAge",
    EnableHighAccuracy = "enableHighAccuracy",
    Timeout = "timeout",
    EnableManualEntry = "enableManualEntry"
}
export interface LocationDetectionType {
    [LocationDetectionEnum.MaximumAge]?: number;
    [LocationDetectionEnum.EnableHighAccuracy]?: boolean;
    [LocationDetectionEnum.Timeout]?: number;
    [LocationDetectionEnum.EnableManualEntry]?: boolean;
}
export declare const LocationDetectionDefaults: LocationDetectionType;
