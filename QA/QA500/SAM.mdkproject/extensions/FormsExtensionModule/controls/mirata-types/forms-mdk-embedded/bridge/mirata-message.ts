/*!
 * Copyright 2024 Mirata Software LLC
 */
/* eslint-disable max-classes-per-file */
import { v4 as uuid } from "uuid"
// Note: The following three imports need to be on separate lines due to how
// this file is consumed by the "forms-mdk-extension-control" project (see
// "scripts/install-types.sh" in that project).
/* eslint-disable import/no-duplicates */
import { CompleteTransitionResult } from "../../forms-engine/workflow/complete-transition-result"
import { DataTableFromEngineContainer } from "../../forms-engine/data/data-source"
import { LocationDetectionType, LocationType } from "../../forms-engine/field/location-type"

import { PickMediaOptions } from "../../forms-renderer/pick-media-options"
import { AlertWindowMessage, ConsoleWindowMessage, OnErrorWindowMessage } from "../window-messages"
import { EmittableError } from "../emit-error"
import { DataMappingRequest } from "../data-mapping-messages"
import { SubmissionImageRequest } from "../image-messages"
import { OpenUrlRequest } from "../open-url-messages"
import { RendererError } from "../renderer-error"
import { TransitionCompletedData } from "../transition-completed-messages"

export enum MirataMessageOpcode {
  /*
   * Notification messages
   *
   * Error notification and debugging messages sent from the WebView to Native with
   * no corresponding response message.
   */
  // Intercepts the output of JavaScript alert() calls. These statements are
  // primarily used for debugging purposes as realtime breakpoint debugging of the
  // Mirata engine and renderer logic running inside the {N} WebView is not possible
  // on the MDK platform
  ALERT = "ALERT",
  // Intercepts the output of JavaScript console.log() and console.error() calls.
  // Primarily used for debugging for the reason stated above for alert() calls.
  CONSOLE = "CONSOLE",
  // Debug message that is sent directly through the {N} WebView Interface
  DEBUG = "DEBUG",
  // Intercepts unhandled JavaScript exceptions
  ON_ERROR = "ON_ERROR",
  // The following are context-specific error notification messages
  ERROR_ENGINE_CONTAINER = "ERROR_ENGINE_CONTAINER",
  ERROR_RENDERING = "ERROR_RENDERING",
  ERROR_TRANSITION = "ERROR_TRANSITION",
  ERROR_TRANSITION_INVALID_FORM_FIELD = "ERROR_TRANSITION_INVALID_FORM_FIELD",
  ERROR_TRANSITION_INVALID_DIALOG_FIELD = "ERROR_TRANSITION_INVALID_DIALOG_FIELD",
  ERROR_RENDERER_CALLBACK = "ERROR_RENDERER_CALLBACK",
  /*
   * Data request messages
   *
   * Messages sent from the WebView to Native requesting data that result in a
   * corresponding response message being generated that provides the requested data.
   */
  // The following messages request data from Native integration.
  DATA_MAPPING_VALUE = "DATA_MAPPING_VALUE",
  DATA_TABLE_DATA = "DATA_TABLE_DATA",
  LOCATION_DATA = "LOCATION_DATA",
  MIRATA_IMAGE = "MIRATA_IMAGE",
  NATIVE_IMAGE = "NATIVE_IMAGE",
  PHOTO = "PHOTO",
  SUBMISSION_IMAGE = "SUBMISSION_IMAGE",

  /*
   * Action request messages
   *
   * Messages sent from the WebView to Native requesting data that request a specific
   * native action be performed, with the corresponding response message relaying
   * the action's execution status.
   */
  // The following message requests that the Native integration submit a URI/URL to
  // the native operating system.
  // openUrlRequest = "openUrlRequest",
  OPEN_URL = "OPEN_URL",
  /*
   * Mirata event notification messages
   *
   * Messages sent from the WebView to Native notifying the integration of a Mirata
   * Form event, with the corresponding reply message relaying the status of the
   * integration's event response.
   */
  // The following message notifiies the Native integration that a Mirata from transition
  // has completed and provides all the data necessary to generate a new form submission.
  // transitionCompleted = "transitionCompleted"
  TRANSITION_COMPLETED = "TRANSITION_COMPLETED"
}

export interface MirataMessage<T = void> {
  readonly id: string
  readonly opcode: MirataMessageOpcode
  readonly data?: T
  readonly request: boolean
}

export abstract class MirataRequestMessage<T = void> implements MirataMessage<T> {
  readonly id: string
  readonly request: boolean = true

  constructor(
    readonly opcode: MirataMessageOpcode,
    readonly data?: T
  ) {
    this.id = uuid()
  }
}

export abstract class MirataResponseMessage<R = void, T = void> implements MirataMessage<T> {
  readonly id: string
  readonly opcode: MirataMessageOpcode
  readonly request: boolean = false

  constructor(
    requestMessage: MirataRequestMessage<R>,
    readonly data?: T,
    readonly error = false
  ) {
    this.opcode = requestMessage.opcode
    this.id = requestMessage.id
    this.error = this.isError() || error
  }

  isError(): boolean {
    return this.data instanceof Error
  }
}

export class AlertMessage extends MirataRequestMessage<AlertWindowMessage> {
  constructor(message: AlertWindowMessage) {
    super(MirataMessageOpcode.ALERT, message)
  }
}

export class ConsoleMessage extends MirataRequestMessage<ConsoleWindowMessage> {
  constructor(messageData: ConsoleWindowMessage) {
    super(MirataMessageOpcode.CONSOLE, messageData)
  }
}

export class DebugMessage extends MirataRequestMessage<string> {
  constructor(messageData: string) {
    super(MirataMessageOpcode.DEBUG, messageData)
  }
}

export class OnErrorMessage extends MirataRequestMessage<OnErrorWindowMessage> {
  constructor(messageData: OnErrorWindowMessage) {
    super(MirataMessageOpcode.ON_ERROR, messageData)
  }
}

export class EngineContainerError extends MirataRequestMessage<EmittableError> {
  constructor(error: EmittableError) {
    super(MirataMessageOpcode.ERROR_ENGINE_CONTAINER, error)
  }
}

export class RenderingError extends MirataRequestMessage<EmittableError> {
  constructor(error: EmittableError) {
    super(MirataMessageOpcode.ERROR_RENDERING, error)
  }
}

export class TransitionError extends MirataRequestMessage<EmittableError> {
  constructor(error: EmittableError) {
    super(MirataMessageOpcode.ERROR_TRANSITION, error)
  }
}

export class TransitionInvalidFormFieldError extends MirataRequestMessage<EmittableError> {
  constructor(error: EmittableError) {
    super(MirataMessageOpcode.ERROR_TRANSITION_INVALID_FORM_FIELD, error)
  }
}

export class TransitionInvalidDialogFieldError extends MirataRequestMessage<EmittableError> {
  constructor(error: EmittableError) {
    super(MirataMessageOpcode.ERROR_TRANSITION_INVALID_DIALOG_FIELD, error)
  }
}

export class RendererCallbackError extends MirataRequestMessage<RendererError> {
  constructor(error: EmittableError, localContext?: Record<string, unknown>) {
    super(MirataMessageOpcode.ERROR_RENDERER_CALLBACK, { error, localContext })
  }
}

export class DataMappingValueRequestMessage extends MirataRequestMessage<DataMappingRequest> {
  constructor(request: DataMappingRequest) {
    super(MirataMessageOpcode.DATA_MAPPING_VALUE, request)
  }
}

export class DataMappingValueResponseMessage extends MirataResponseMessage<DataMappingRequest, unknown> {
  constructor(requestMessage: MirataRequestMessage<DataMappingRequest>, value: unknown, error?: boolean) {
    super(requestMessage, value, error)
  }
}

export class DataTableDataRequestMessage extends MirataRequestMessage<string> {
  constructor(idOrName: string) {
    super(MirataMessageOpcode.DATA_TABLE_DATA, idOrName)
  }
}

export class DataTableDataResponseMessage extends MirataResponseMessage<string, DataTableFromEngineContainer | Error> {
  constructor(requestMessage: MirataRequestMessage<string>, response: DataTableFromEngineContainer | Error, error?: boolean) {
    super(requestMessage, response, error)
  }
}

export class LocationDataRequestMessage extends MirataRequestMessage<LocationDetectionType> {
  constructor(options: LocationDetectionType) {
    super(MirataMessageOpcode.LOCATION_DATA, options)
  }
}

export class LocationDataResponseMessage extends MirataResponseMessage<LocationDetectionType, LocationType | Error> {
  constructor(requestMessage: MirataRequestMessage<LocationDetectionType>, location: LocationType | Error, error?: boolean) {
    super(requestMessage, location, error)
  }
}

export class MirataImageRequestMessage extends MirataRequestMessage<string> {
  constructor(imageId: string) {
    super(MirataMessageOpcode.MIRATA_IMAGE, imageId)
  }
}

export class MirataImageResponseMessage extends MirataResponseMessage<string, string | Error> {
  constructor(requestMessage: MirataRequestMessage<string>, imageData: string | Error, error?: boolean) {
    super(requestMessage, imageData, error)
  }
}

export class NativeImageRequestMessage extends MirataRequestMessage<PickMediaOptions> {
  constructor(options: PickMediaOptions) {
    super(MirataMessageOpcode.NATIVE_IMAGE, options)
  }
}

export class NativeImageResponseMessage extends MirataResponseMessage<PickMediaOptions, Array<string> | Error> {
  constructor(requestMessage: MirataRequestMessage<PickMediaOptions>, imageData: Array<string> | Error, error?: boolean) {
    super(requestMessage, imageData, error)
  }
}

export class OpenUrlRequestMessage extends MirataRequestMessage<OpenUrlRequest> {
  constructor(request: OpenUrlRequest) {
    super(MirataMessageOpcode.OPEN_URL, request)
  }
}

export class OpenUrlResponseMessage extends MirataResponseMessage<OpenUrlRequest, undefined | Error> {
  constructor(requestMessage: MirataRequestMessage<OpenUrlRequest>, response: undefined | Error, error?: boolean) {
    super(requestMessage, response, error)
  }
}

export class PhotoRequestMessage extends MirataRequestMessage<number | undefined> {
  constructor(maxSize?: number) {
    super(MirataMessageOpcode.PHOTO, maxSize)
  }
}

export class PhotoResponseMessage extends MirataResponseMessage<number | undefined, string | Error> {
  constructor(requestMessage: MirataRequestMessage<number | undefined>, imageData: string | Error, error?: boolean) {
    super(requestMessage, imageData, error)
  }
}

export class SubmissionImageRequestMessage extends MirataRequestMessage<SubmissionImageRequest> {
  constructor(request: SubmissionImageRequest) {
    super(MirataMessageOpcode.SUBMISSION_IMAGE, request)
  }
}

export class SubmissionImageResponseMessage extends MirataResponseMessage<SubmissionImageRequest, string | Error> {
  constructor(requestMessage: MirataRequestMessage<SubmissionImageRequest>, imageData: string | Error, error?: boolean) {
    super(requestMessage, imageData, error)
  }
}

export class TransitionCompletedRequestMessage extends MirataRequestMessage<TransitionCompletedData> {
  constructor(completionData: TransitionCompletedData) {
    super(MirataMessageOpcode.TRANSITION_COMPLETED, completionData)
  }
}

export class TransitionCompletedResponseMessage extends MirataResponseMessage<TransitionCompletedData, CompleteTransitionResult> {
  constructor(requestMessage: MirataRequestMessage<TransitionCompletedData>, response: CompleteTransitionResult, error?: boolean) {
    super(requestMessage, response, error)
  }
}
