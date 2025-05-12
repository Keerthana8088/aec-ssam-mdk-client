/*!
 * Copyright 2022 Mirata Software LLC
 */
export enum DependencyType {
    BackendAction = "BackendActionDefinition",
    ConnectInfo = "ConnectInfo",
    Dashboard = "Dashboard",
    DataTable = "DataTable",
    DataTableMaster = "DataTableMaster",
    FormDefinition = "Definition",
    FormType = "FormType",
    FunctionalGroup = "FunctionalGroup",
    Image = "Image",
    Job = "Job",
    Mapping = "Mapping",
    Organization = "Organization",
    QueryExpression = "QueryExpression",
    RoleRights = "RoleRights",
    Schedule = "Schedule",
    Submission = "Submission",
    TemplateDefinition = "TemplateDefinition",
    User = "User",
    WorkFlow = "WorkFlow"
}
export interface DefinitionDependency {
    type: DependencyType;
    id: string;
}
