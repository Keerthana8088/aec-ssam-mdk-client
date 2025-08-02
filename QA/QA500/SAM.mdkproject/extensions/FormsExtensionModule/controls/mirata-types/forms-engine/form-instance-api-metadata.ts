/*!
 * Copyright 2022 Mirata Software LLC
 *
 * Metadata for Form Instances for calling the REST API
 */
import { DefinitionDependency, DependencyType } from "./definition-dependency";
import { BackendUpdateData, TransitionLogEntry } from "./workflow/transition-log-entry";
export interface APIFormInstanceAssignment {
    userIdList: Array<string>;
    groupIdList: Array<string>;
}
export interface SubmissionDependency extends DefinitionDependency {
    type: DependencyType.Image;
}
export type APIFormInstanceBackendUpdate = BackendUpdateData;
export type HeaderFieldData = boolean | number | string | null;
export interface ImageDataType {
    id: string;
    image: string;
}
export interface APIFormInstanceMetaData {
    id: string;
    version: number;
    baseVersion: number;
    organizationId: string;
    definitionId: string;
    definitionVersion: number;
    formType: string;
    assignedTo?: APIFormInstanceAssignment;
    assignedBy: string;
    assignedAt: number;
    submittedBy: string;
    submittedAt: number;
    createdBy: string;
    createdAt: number;
    status: string;
    headerInfo: Record<string, HeaderFieldData>;
    responseData: Record<string, HeaderFieldData>;
    backendUpdateList: Array<APIFormInstanceBackendUpdate>;
    transitionLogEntry?: Omit<TransitionLogEntry, "backendUpdates">;
    dependencies: Array<SubmissionDependency>;
    images: Array<ImageDataType>;
}
export type APIFormInstanceMetaWithOptionals = Partial<APIFormInstanceMetaData> & {
    definitionId: string;
    definitionVersion: number;
    organizationId: string;
};
