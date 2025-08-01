/*!
 * Copyright 2023 Mirata Software
 */
import { DefinitionDependency } from "../forms-engine/definition-dependency";
import { FormMetaVersionedData } from "./formMetaData";
export interface FormDefinitionMetaData extends FormMetaVersionedData {
    formType: string;
    /** The dependencies. This calculated when the definition is uploaded */
    dependencies: Array<DefinitionDependency>;
}
