/*!
 * Copyright 2022 Mirata Software
 */
export enum LogInfoSource {
    Unknown = "unknown",
    Repository = "repository",
    Inbox = "inbox",
    Backend = "backend",
    AdminTool = "admin",
    Designer = "designer",
    MDK = "mdk",
    Script = "script",
    FOIL = "foil",
    DataCopyLambda = "datacopylambda"
}
export enum InboxPlatform {
    Web = "web",
    Ios = "iOS",
    Android = "android",
    Windows = "windows"
}
/** Values from the Lambda context */
export interface AwsInfo {
    awsRequestId: string;
    logGroupName: string;
    logStreamName: string;
    functionName: string;
}
export interface ClientInfo {
    userAgent: string;
    url: string;
    platform?: InboxPlatform;
}
export enum MdkPlatform {
    Ios = "iOS",
    Android = "Android"
}
/**
 * NOTE: On the MDK platform, some of the properties defined in the "MdkInfo"
 * interface are utilized by pure JavaScript logic that has no visibility to this
 * TypeScript definition. Therefore, if any property modifications are performed,
 * a SSAM+Forms metadata impact analysis must also be performed.
 */
export interface MdkInfo {
    mdkPage: string;
    platform: MdkPlatform;
    sapUserId: string;
    integrationContextData?: string;
    action?: string;
    rule?: string;
    errorInfo?: string;
    errorData?: Record<string, unknown>;
    formSubmissionQueryOptions?: string;
    userErrorInfo?: string;
}
/** Information about a user who is not necessarily the one logged in */
export interface UserInfo {
    emailAddress: string;
    providerName: string;
}
export interface FoilInfo {
    /** process.env.VCAP_APPLICATION.application_name */
    btpApplicationName: string;
    /** process.env.VCAP_APPLICATION.organization_name */
    btpOrganizationName: string;
    /** process.env.VCAP_APPLICATION.space_name */
    btpSpace: string;
    /** process.env.odata_destination */
    destinationName: string;
    /** HTTP method, usually GET */
    method: string;
    /** URL of HTTP request coming into FOIL */
    url: string;
}
type packages = "forms-admin" | "forms-common-interfaces" | "forms-designer" | "forms-engine" | "forms-inbox" | "forms-mdk-client" | "forms-mdk-embedded" | "forms-mdk-extension-control" | "forms-odata-interface-layer" | "forms-renderer" | "forms-repository-interface" | "forms-restapi" | "forms-sam-2105-metadata" | "forms-sam-2110-metadata" | "forms-sam-2210-metadata" | "forms-sam-edm" | "forms-data-copy-lamdba";
export type PackageVersions = Partial<Record<packages, string>>;
export interface LogContextData {
    awsInfo: AwsInfo;
    backendActionId: string;
    backendActionName: string;
    clientInfo: ClientInfo;
    component: string;
    connectionId: string;
    connectionName: string;
    dashboardId: string;
    dashboardVersion: number;
    dataTableId: string;
    dataTableName: string;
    definitionId: string;
    definitionVersion: number;
    foilInfo: FoilInfo;
    imageId: string;
    integrationDataMappingId: string;
    jobId: string;
    mdkInfo: Partial<MdkInfo>;
    runJobId: string;
    scheduleId: string;
    source: LogInfoSource;
    submissionId: string;
    submissionVersion: number;
    transitionName: string;
    userGroupId: string;
    userInfo: UserInfo;
    versions: PackageVersions;
    workFlowId: string;
    workFlowVersion: number;
}
type FieldsOfTypeOrNever<MyInterface, T> = {
    [K in keyof MyInterface]: MyInterface[K] extends T ? K : never;
}[keyof MyInterface];
type FieldsOfType<MyInterface, T> = {
    [P in FieldsOfTypeOrNever<MyInterface, T>]: MyInterface[P];
};
export type LogContextStrings = keyof FieldsOfType<LogContextData, string>;
export type LogContextNumbers = keyof FieldsOfType<LogContextData, number>;
export declare class LogContext {
    private static _data;
    static get data(): Readonly<Partial<LogContextData>>;
    static set(key: LogContextNumbers, value: number | null | undefined): void;
    static set(key: LogContextStrings, value: string | null | undefined): void;
    private static setLambdaContext;
    static clear(key: keyof LogContextData): void;
    static resetContext(data?: Partial<LogContextData>): void;
    static resetToLambdaContext(context: AwsInfo, data?: Partial<LogContextData>): void;
}
export {};
