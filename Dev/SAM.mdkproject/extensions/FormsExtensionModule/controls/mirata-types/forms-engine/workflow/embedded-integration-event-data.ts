/*!
 * Copyright 2023 Mirata Software
 */
import { TransitionWithFieldsUpdate } from "./transition-with-fields-update";
export interface EmbeddedIntegrationEventData extends TransitionWithFieldsUpdate {
    readonly integration: string;
}
