/*!
 * Copyright 2023 Mirata Software
 */

/**
 * Implements the Mirata Forms MDK extension
 */
import { Application, CoreTypes, EventData, knownFolders, ImageAsset, ImageSource, path, Utils, WebView } from "@nativescript/core"
import { File as NSFile } from "@nativescript/core/file-system"

// NativeScript Plugin Imports
/**
 * The 'eslint-disable-next-line' directives applied to several of the import
 * statements below are required because eslint does not properly handle
 * "embedded" node_modules directories (but only some of the time). The way
 * this repository is structured, the affected import statements reference
 * packages located in the '<repository root>/src/node_modules' directory, and
 * not the '<repository root>/node_modules' directory. For a reason that
 * remains unknown, eslint highlights several of the import statements with the
 * error "Unable to resolve path to module '<module name>'", even though the
 * VS-Code language plugins, as well as the TypeScript transpiler (tsc), are
 * able to resolve the same import references without issue.
 */
// eslint-disable-next-line import/no-unresolved
import * as CameraInterface from "@mirata/forms-mdk-nativescript-camera-plugin"
// eslint-disable-next-line import/no-unresolved
import * as geolocation from "@nativescript/geolocation"
// eslint-disable-next-line import/no-unresolved
import * as ImagePicker from "@nativescript/imagepicker"
import { ObservableArray } from "@nativescript/core/data/observable-array"
// eslint-disable-next-line import/no-unresolved
import { WebViewInterface } from "nativescript-webview-interface"

// SAP SDK Imports
import { BaseObservable } from "mdk-core/observables/BaseObservable"
import { DataQueryBuilder } from "mdk-core/builders/odata/DataQueryBuilder"
import { EventHandler } from "mdk-core/EventHandler"
import { IControl } from "mdk-core/controls/IControl"
import { IControlData } from "mdk-core/controls/IControlData"
import { ValueResolver } from "mdk-core/utils/ValueResolver"
import { LoggerManager } from "mdk-sap"

// Mirata Typescript type definition imports
import {
  ActionData,
  ErrorClass,
  ErrorInfo,
  ErrorMessage,
  ExtensionProperties,
  ExternalCommand,
  ExternalCommandResult,
  ExtensionControlCommand,
  ExtensionControlCommandResult,
  FormDataFormat,
  FormDataTableData,
  FormDataTableMasterData,
  FormInputParameters,
  IntegrationEventData,
  LogInfo,
  MirataFormsClientData
} from "./types"

// Mirata Extension Control type imports
import { FormActionBarItems } from "./FormActionBarItems"
import { FormDataMapping } from "./FormDataMapping"
import { FormSubmission } from "./FormSubmission"
import { FormUsersGroups } from "./FormUsersGroups"
import { FormUxEvaluation } from "./FormUxEvaluation"
// Common Interfaces type imports
import { LogContextData } from "./mirata-types/forms-common-interfaces/log-context"
// Engine type imports
import { APIFormInstanceAssignment, APIFormInstanceMetaWithOptionals } from "./mirata-types/forms-engine/form-instance-api-metadata"
import { CompleteTransitionResult } from "./mirata-types/forms-engine/workflow/complete-transition-result"
import { DataTableEntryFromEngineContainer, DataTableFromEngineContainer } from "./mirata-types/forms-engine/data/data-source"
import { FormUser } from "./mirata-types/forms-engine/form-user"
import { LocationDetectionType, LocationType } from "./mirata-types/forms-engine/field/location-type"
import { PickMediaOptions } from "./mirata-types/forms-renderer/pick-media-options"
// FOIL type imports
import { ODataFormDefinitionMeta } from "./mirata-types/forms-odata-interface-layer/types"
// MDK Embedded type imports
import { DataMappingRequest } from "./mirata-types/forms-mdk-embedded/data-mapping-messages"
import { DeferredPromise } from "./mirata-types/forms-mdk-embedded/deferred-promise"
import { EmitError, EmittableError } from "./mirata-types/forms-mdk-embedded/emit-error"
import { FormSubmissionData } from "./mirata-types/forms-mdk-embedded/transition-completed-messages"
import { MessageBridge, Aspect } from "./mirata-types/forms-mdk-embedded/bridge/message-bridge"
import {
  AlertMessage,
  ConsoleMessage,
  DataMappingValueRequestMessage,
  DataMappingValueResponseMessage,
  DataTableDataRequestMessage,
  DataTableDataResponseMessage,
  EngineContainerError,
  LocationDataRequestMessage,
  LocationDataResponseMessage,
  MirataImageRequestMessage,
  MirataImageResponseMessage,
  MirataMessageOpcode,
  NativeImageRequestMessage,
  NativeImageResponseMessage,
  OpenUrlRequestMessage,
  OpenUrlResponseMessage,
  OnErrorMessage,
  PhotoRequestMessage,
  PhotoResponseMessage,
  RendererCallbackError,
  RenderingError,
  SubmissionImageRequestMessage,
  SubmissionImageResponseMessage,
  TransitionError,
  TransitionCompletedRequestMessage,
  TransitionCompletedResponseMessage,
  TransitionInvalidFormFieldError,
  TransitionInvalidDialogFieldError
} from "./mirata-types/forms-mdk-embedded/bridge/mirata-message"

import { OpenUrlRequest } from "./mirata-types/forms-mdk-embedded/open-url-messages"

export class FormsExtensionClass extends IControl {
  private _logger: LoggerManager
  private _observable: BaseObservable

  private _webView: WebView
  private _webViewInterface: WebViewInterface
  private _messageBridge: MessageBridge

  private _currentFormDefinition: ODataFormDefinitionMeta
  private _formUser: FormUser
  private _formActionBarItems: FormActionBarItems
  private _initialWebviewLoadedEvent = true
  private _initialWebviewLoadFinishedEvent = true
  private _inputParameters: FormInputParameters
  private _isUxFormDisplayed = false
  private _organizationId: string

  // The maximum allowable horizontal error (in meters) for Location data to be
  // considured "accurate"
  private _locationMaxHortizontalError = 35
  // The most recently obtained Location data (if any)
  private _previousLocationData: geolocation.Location | undefined
  // Area (subobject) of the global MDK Client Data Object to hold Mirata data
  // for creating a submission
  private _mirataFormsClientData: MirataFormsClientData
  // Area (subobject) of the global MDK Client Data Object to hold Mirata data
  // pertaining the state of action bar icons on the "FormsExtensionControlPage"
  private _isFormUnlockEnabled: boolean

  /**
   * Called by the MDK framework to initialize the view of the extension control.
   *
   * NOTE: the signature of this extended class function is not defined to
   * receive a promise as a return value. Returning a promise can (and has)
   * caused unexpected and/or invalid MDK extension control intialization
   * functionality to occur.
   *
   * @param {IControlData} props  provides the view's context and the a reference
   *    to the parent MDK Page
   * @returns {void}
   */
  public initialize(props: IControlData): void {
    try {
      super.initialize(props)
      // A DataQueryBuilder class instance is only available in the context
      // object of specific subclasses of the ControlProxy class. Access to
      // an instance of this class is required by rules that are invoked by
      // this control (and passed its context variable) when a "UX" form is
      // being presented.
      // eslint-disable-next-line dot-notation
      if (!this.controlProxy["dataQueryBuilder"]) {
        // eslint-disable-next-line dot-notation
        this.controlProxy["dataQueryBuilder"] = function (query?: string) {
          return new DataQueryBuilder(this.controlProxy, query)
        }
      }

      this._logger = this.controlProxy.getPageProxy().getLogger()

      // Initialize the key of the "MDK global" Client Data object that will
      // be used to pass data to MDK Actions and Rules called by this control.
      this._mirataFormsClientData = (this.controlProxy.getClientData() as Record<string, unknown>).MirataFormsData = {} as MirataFormsClientData

      // Instantiate the NativeScript webview
      this._webView = new WebView()

      // Define platform-specific webview settings
      if (Application.ios) {
        // Without setting a large height, the view isn't rendered with a
        // flexible height in iOS. This is used in the SAP tutorial for their
        // Map extension and appears to be working well here too.
        this._webView.height = 10000
      }

      // The webview events of interest to this MDK control
      const events: string = WebView.loadFinishedEvent + "," + WebView.loadedEvent
      // Register the event handler for the webview events of interest
      this._webView.addEventListener(
        events,
        (eventData: EventData) => {
          void (async () => {
            await this.webViewCallback(eventData)
          })()
        },
        this
      )
    } catch (error) {
      const component = "Intialization (phase 1)"
      void this.errorHandler(error, ErrorClass.fatal, this.getErrorData(ErrorMessage.form, { component }))
      throw error
    }
  }

  /**
   * The event listerner callback function registered with the Nativescript
   * WebView control instance.
   * @param {EventData} eventData Data about the WebView event that occurred
   * @returns {Promise<void>}
   */
  public async webViewCallback(eventData: EventData): Promise<void> {
    if (eventData.eventName === WebView.loadedEvent && this._initialWebviewLoadedEvent) {
      // The native webview that backs the NativeScript webview now exists.
      try {
        if (!this._logger.isTurnedOn) {
          void this._logger.on()
        }
        if (Application.android) {
          // On Android, need to explicitly provide the webview with permission
          // to access files on the file system via the file:// URI that are not
          // located in the designated "asset" or "res" project directories
          this._webView.android.getSettings().setAllowFileAccess(true)
        }
        // If multiple webview "loaded" events are received, only process the
        // first one received.
        this._initialWebviewLoadedEvent = false
        // Instantiate the NativeScript webview interface and associate it with
        // the NativeScript webview
        this._webViewInterface = new WebViewInterface(this._webView)
        // Instantiate the Mirata MessageBridge class which provides a
        // NativeScript <-> WebView messaging interface "wrapper" around
        // the NativeScript-based WebViewInterface messaging interface
        this._messageBridge = new MessageBridge(this._webViewInterface, Aspect.NATIVE)

        // Register handlers for the different types of messages sent via the
        // Mirata MessageBridge from the Mirata engine/renderer running inside
        // the {N} WebView..

        // Event source is alert() calls performed by Mirata logic running in the webview
        this._messageBridge.on(MirataMessageOpcode.ALERT, this.handleAlertWindowMessage.bind(this))
        // Event source is console.log() and console.error() calls performed by Mirata logic running in the webview
        this._messageBridge.on(MirataMessageOpcode.CONSOLE, this.handleConsoleWindowMessage.bind(this))
        // Event source is uncaught window.onerror() events from Mirata logic running in the webview
        this._messageBridge.on(MirataMessageOpcode.ON_ERROR, this.handleOnErrorWindowMessage.bind(this))
        // Event source is the the Forms Engine
        this._messageBridge.on(MirataMessageOpcode.ERROR_ENGINE_CONTAINER, this.handleEngineContainerError.bind(this))
        // Event source is the the Forms Renderer
        this._messageBridge.on(MirataMessageOpcode.ERROR_RENDERING, this.handleDisplayFormError.bind(this))
        // Event source is the the Forms Renderer
        this._messageBridge.on(MirataMessageOpcode.ERROR_TRANSITION, this.handleFormTransitionError.bind(this))
        // Event source is the the Forms Renderer
        this._messageBridge.on(MirataMessageOpcode.ERROR_TRANSITION_INVALID_FORM_FIELD, this.handleInvalidFormFieldTransitionError.bind(this))
        // Event source is the the Forms Renderer
        this._messageBridge.on(MirataMessageOpcode.ERROR_TRANSITION_INVALID_DIALOG_FIELD, this.handleInvalidDialogFieldTransitionError.bind(this))
        // Event source is the the Forms Renderer
        this._messageBridge.on(MirataMessageOpcode.ERROR_RENDERER_CALLBACK, this.handleRendererCallbackError.bind(this))
        // Event source is the Forms Engine
        this._messageBridge.on(MirataMessageOpcode.DATA_MAPPING_VALUE, this.handleDataMappingValueRequest.bind(this))
        // Event source is the Forms Engine
        this._messageBridge.on(MirataMessageOpcode.TRANSITION_COMPLETED, this.handleTransitionCompleted.bind(this))
        // Event source is the Forms Renderer
        this._messageBridge.on(MirataMessageOpcode.DATA_TABLE_DATA, this.handleGetDataTableData.bind(this))
        // Event source is the Forms Engine
        this._messageBridge.on(MirataMessageOpcode.LOCATION_DATA, this.handleGetLocationData.bind(this))
        // Event source is the Forms Engine
        this._messageBridge.on(MirataMessageOpcode.MIRATA_IMAGE, this.handleGetMirataImage.bind(this))
        // Event source is the Forms Engine
        this._messageBridge.on(MirataMessageOpcode.SUBMISSION_IMAGE, this.handleGetSubmissionImage.bind(this))
        // Event source is the Forms Renderer
        this._messageBridge.on(MirataMessageOpcode.NATIVE_IMAGE, this.handleGetNativeImage.bind(this))
        // Event source is the Forms Renderer
        this._messageBridge.on(MirataMessageOpcode.PHOTO, this.handleGetPhoto.bind(this))
        // Event source is the Forms Engine
        this._messageBridge.on(MirataMessageOpcode.OPEN_URL, this.handleOpenUrlRequest.bind(this))
        // Construct the URI to the HTML file that contains the <script> tags
        // that will load the Forms engine/renderer JavaScript-based logic
        const indexPath = path.join(knownFolders.currentApp().path, "branding/dist", "index.html")
        // Note: because the following statement loads an HTML file from the
        // file system, (on the Android platform) it must be executed after the
        // webview has been provided permission to access files via the file://
        // URI (performed in the initialize() function). Otherwise, a race
        // condition can result were the webview can display an error stating
        // that the file cannot be loaded due to "access denied".
        this._webView.src = indexPath
      } catch (error) {
        // Show the user the same error message as the Inbox.
        const component = "Intialization (phase 2)"
        void this.errorHandler(error, ErrorClass.fatal, this.getErrorData(ErrorMessage.form, { component }))
        throw error
      }
    } else if (eventData.eventName === WebView.loadFinishedEvent && this._initialWebviewLoadFinishedEvent) {
      // The static HTML file that loads the Mirata Forms Engine/Render has now
      // been loaded by the webview.

      let formUsersGroups: FormUsersGroups
      try {
        // Note: the logic in this try/catch block (and the next one too) can
        // legitimately be considered Mirata MDK Extension Control
        // intiailization logic. However, the logic includes async function
        // calls and the MDK extension control's (extended) class function
        // "initialize()" does not support a promise return type.

        // If multiple webview "load finished" events are received, only
        // process the first one.
        this._initialWebviewLoadFinishedEvent = false

        // Get the metadata definition of this Form Extension Control
        // Note: MDK defines this property's type as "any"
        const metadataDef = this.definition()
        // Verify that an object has been defined and associated with the 'ExtensionProperties' key
        if (!metadataDef?.data?.ExtensionProperties || typeof metadataDef.data.ExtensionProperties !== "object") {
          throw new Error("'ExtensionProperties' must be defined and be an object.")
        }
        // Retrieve and validate the input parameters passed to this control via
        // the "ExtensionsProperties" object
        this._inputParameters = await this.processInputParameters(metadataDef.data.ExtensionProperties)

        // Store the current user's Mirata user info as, it may need to be
        // referenced if and when a "form transition event" notification
        // message is received from the Forms engine instance that is
        // currently being configured for use (see function
        // "handlePostMessage()" below).
        formUsersGroups = new FormUsersGroups(this.context, this._inputParameters.formService)
        this._formUser = await formUsersGroups.thisUser
        // Store the current user's organization ID
        this._organizationId = await formUsersGroups.organizationId
      } catch (error) {
        // Show the user the same error message as the Inbox.
        const component = "Intialization (phase 3)"
        void this.errorHandler(error, ErrorClass.fatal, this.getErrorData(ErrorMessage.form, { component }))
        throw error
      }

      try {
        // Fetch the requested form definition from the OData entity set. This
        // logic is placed in its own try/catch block because not having the
        // requested form definition present in the local OData data store is a
        // specific error condition that can be simply described to the mobile
        // user, thus (hopefully) expediting the resolution of the issue.
        this._currentFormDefinition = await this.getFormDefinition()
      } catch (error) {
        const component = "Form definition query"
        error = await this.errorHandler(error, ErrorClass.fatal, this.getErrorData(ErrorMessage.formNotFound, { component }))
        throw error
      }
      // Determine if the form is a UX form
      this._isUxFormDisplayed = this._currentFormDefinition.uxForm

      try {
        // Determine and record if the user has the right to modify "locked" forms
        // (i.e.- not assigned to the user) of the type about to be rendered. If
        // so, the user will be allowed to unlock the form.
        this._isFormUnlockEnabled = formUsersGroups.canUserModifyUnassignedSubmissions(this._formUser, this._currentFormDefinition.formType)
      } catch (error) {
        const component = "Get form user roles"
        error = await this.errorHandler(error, ErrorClass.fatal, this.getErrorData(ErrorMessage.userRoles, { component }))
        throw error
      }

      // Instantiate the object that will manage the visibility and enabled
      // states of the Mirata buttons present in the Action Bar of the MDK
      // page that presents the Mirata MDK extension control
      this._formActionBarItems = new FormActionBarItems(this.controlProxy, this._isFormUnlockEnabled)

      // Initially assume no previous submission exists for the form about
      // to be displayed, in which case the form needs to be unlocked
      // so that the user can enter data and create the first submission.
      let isFormLocked = false
      // If a previous submission exists for the form about to be displayed,
      // the form data from the previous submission will be used to populate
      // the form fields so the user can continue working on the form.
      let initialFormData: string | Record<string, unknown> | undefined

      try {
        if (this._isUxFormDisplayed) {
          // UX forms do not generate submissions, so hide the ActionBar
          // with the "Save", "Lock", and "Unlock" buttons.
          this._formActionBarItems.hide()
        } else {
          // Instantiate the object that will manage the retrieval of form
          // submissions (if any) for the form about to be displayed.
          const formSubmission = new FormSubmission(this.context, this._inputParameters.formService, this._inputParameters.formSubmissionQueryOptions)
          // Retrieve the latest submission for the requested form, if any.
          // If a previous submission does not exist, undefined is returned.
          const previousSubmissionFormData = await formSubmission.getFormDataFromPreviousSubmission(FormDataFormat.object)
          if (previousSubmissionFormData) {
            initialFormData = previousSubmissionFormData
            // Determine if the current user was assigned to the previous
            // submission. If not, the form is locked.
            isFormLocked = !(await formSubmission.isUserAssignedToPreviousSubmission(await formUsersGroups.thisUser))
          }
          // Update the ActionBar buttons based on the current locked state
          // of the current form
          this._formActionBarItems.update(isFormLocked)
        }
        // Log the form presentation specifics
        const logMessage =
          `Mirata Forms MDK Control: presenting ${initialFormData ? "new" : "existing"} form '${this._currentFormDefinition.id}' ` +
          `to user ${this._formUser.firstName} ${this._formUser.lastName} (id - ${this._formUser.id}) on ` +
          new Date(Date.now()).toLocaleString()
        void this.logInfo(logMessage)
        // Present the requested form to the mobile user by making a call to the
        // Mirata Renderer running in the webview managed by this control
        this._webViewInterface.callJSFunction("MirataRenderer.displayForm", [
          this._currentFormDefinition.definition,
          initialFormData,
          isFormLocked,
          await formUsersGroups.groups,
          await formUsersGroups.users,
          this._formUser
        ])
      } catch (error) {
        const component = "Form initial rendering"
        error = await this.errorHandler(
          error,
          ErrorClass.fatal,
          this.getErrorData(ErrorMessage.form, { component, mdkInfo: { errorData: { isNewForm: !initialFormData } } })
        )
        throw error
      }
    }
  }

  /**
   * Callback function called when an error is thrown during the execution of
   * the "displayForm()" function executing in the webview
   *
   * @param {RenderingError} request event notification message
   * @returns {Promise<void>}
   */
  private async handleDisplayFormError(request: RenderingError): Promise<void> {
    const error = new EmitError(request.data).error
    const component = "Form initial rendering"
    await this.errorHandler(error, ErrorClass.fatal, this.getErrorData(ErrorMessage.form, { component }))
  }

  /**
   * Callback function for processing "Form Transition Completion" event
   * notifications received from the Forms engine instance running in the {N}
   * webview.
   * @param {TransitionCompletedRequestMessage} request event notification message
   *      containing form data and metadata pertaining to the completion of a
   *      workflow transition
   * @returns {Promise<void>}
   */
  public async handleTransitionCompleted(request: TransitionCompletedRequestMessage): Promise<void> {
    let errorHasOccurred = false
    // Since this function was called, either at least one Embedded Integration
    // Event or the "save form" transition attribute is set (or both). Therefore,
    // populate the Client Data object with all the Mirata-related data that may
    // be required by the Mirata MDK action(s) or rule(s) that will soon be
    // invoked.
    this._mirataFormsClientData.FormSubmissionData = request.data.formSubmissionData
    this._mirataFormsClientData.SubmissionQueryOptions = this._inputParameters.formSubmissionQueryOptions
    this._mirataFormsClientData.Definition = this._currentFormDefinition
    this._mirataFormsClientData.FormUser = this._formUser
    this._mirataFormsClientData.FormRuleInputData = {}

    // If the form is not a UX form, process the "save form" transition and check
    // if the form is still assigned to the current user, and if not, redisplay
    // the form in read-only mode. UX forms do not generate submissions nor get
    // assigned to the current user.
    if (!this._isUxFormDisplayed) {
      // NOTE: if the transition requests to save the form, do that first before
      // processing any (optional) embedded integration events (EIEs). The
      // rule/action pair that creates the form submission leverages the "client
      // data object" to pass data from the rule to the action. The "client data
      // object" is, in turn, tied to the currently displayed MDK page. If a
      // transition EIE executes an action that closes the current MDK page (i.e.-
      // the page that is displaying the Mirata Forms Extension Control), the MDK
      // page is not *immediately* destroyed (even though the execution of the
      // action that closes the page is awaited by the EIE processing logic). And
      // when the "save form" rule/action pair is invoked immediately thereafter,
      // the actual termination of the MDK page may occur during their execution,
      // negatively impacting the rule/action pair's successful completion.

      try {
        // Record if the current user was assigned to the previous submission
        // (if any)
        let wasUserAssignedToPreviousSubmission: boolean
        try {
          wasUserAssignedToPreviousSubmission = await new FormSubmission(
            this.context,
            this._inputParameters.formService,
            this._inputParameters.formSubmissionQueryOptions
          ).isUserAssignedToPreviousSubmission(this._formUser)
        } catch (error) {
          // "isUserAssignedToPreviousSubmission()" throws if there is no
          // previous submission. Do nothing here, and leave
          // "wasUserAssignedToPreviousSubmission" as undefined to signal
          // this condition
        }

        // Create a new submission record
        if (request.data.saveForm) {
          // Create a new (or update an existing) form submission record in the
          // "Submissions" OData data store.
          await this.executeActionOrRule(this._inputParameters.formSave)
        }
        // Check if the form is still assigned to the current user.
        const isAssignedToUser = this.isAssignedToUser(request.data.formSubmissionData.apiFormInstanceMetadata.assignedTo)
        // "isFormLocked" is the negation of "isAssignedToUser"
        const isFormLocked = !isAssignedToUser
        // Update the ActionBar buttons based on the current locked state of the
        // current form
        this._formActionBarItems.update(isFormLocked)
        // Redisplay the form if there is no previous submission and the form is not
        // assigned to the user, or if the assignment to the current user has changed
        // since the previous submission was saved.
        if (
          (wasUserAssignedToPreviousSubmission === undefined && !isAssignedToUser) ||
          (wasUserAssignedToPreviousSubmission !== undefined && wasUserAssignedToPreviousSubmission !== isAssignedToUser)
        ) {
          this.redisplayForm(isFormLocked)
        }
      } catch (error) {
        // If there is more than one error while processing a transition,
        // only notify the user once (but log all occurrences)
        const component = "Form transition completion (save form)"
        if (!errorHasOccurred) {
          await this.errorHandler(
            error,
            ErrorClass.nonFatal,
            this.getErrorData(ErrorMessage.transition, { component, mdkInfo: { errorData: { mdkSaveForm: this._inputParameters.formSave } } })
          )
          errorHasOccurred = true
        } else {
          await this.errorHandler(
            error,
            ErrorClass.logOnly,
            this.getErrorData(ErrorMessage.transition, { component, mdkInfo: { errorData: { mdkSaveForm: this._inputParameters.formSave } } })
          )
        }
      }
    }

    if (request.data.embeddedIntegrationEvents) {
      // Instantiate the object that will manage the display of UX forms
      const formUxEvaluation = new FormUxEvaluation(this.context, this._inputParameters.formService, this._organizationId)
      for (const eieData of request.data.embeddedIntegrationEvents) {
        let eieDefinition: Record<string, string>
        try {
          // Check if the Embedded Integration Event is a UX "Evaluation" Integration Action
          if (await formUxEvaluation.isEvaluationIntegrationAction(eieData.updateName)) {
            // If one or more Input Data fields/values are present, stage them
            // in the Mirata portion of the global Client Data object so that
            // the rules executed by the UX form evaluation process can access
            // them.
            this._mirataFormsClientData.FormRuleInputData = {}
            if (eieData.fields) {
              for (const field of eieData.fields) {
                this._mirataFormsClientData.FormRuleInputData[field.key] = field.value
              }
            }
            // Perform the UX form evaluation
            const uxEvalResult = await formUxEvaluation.performUxEvaluation(eieData.updateName)
            // What gets returned from the UX evaluation? The form ID of the
            // UX form to display, the Embedded Integration Event ID of the
            // Integration Action used to display the UX form, and the Context
            // object that will be provided to the UX form.
            const eie = await this.getIntegrationEvent(uxEvalResult.eieId)
            eieDefinition = JSON.parse(eie.definition)
            // Only "rule" type Integration Actions are supported for displaying
            // a UX form
            if (eieDefinition.key === "action") {
              throw new Error("SSAM UX 'Display' Integration Action must be of type 'rule'; type 'action' is not supported")
            }
            // Get the Client Data object from the Context object provided by the
            // UX evaluation process and stage the Mirata-related data in it.
            const clientData = uxEvalResult.context.clientAPI.getClientData() as Record<string, MirataFormsClientData>
            clientData.MirataFormsData = this._mirataFormsClientData
            // The "form-id" key is used by the UX form to retrieve the form ID
            // of the form to display. Add it using different keys for "implemenation
            // flexibility".
            clientData.MirataFormsData.FormRuleInputData["form-id"] = uxEvalResult.formId
            clientData.MirataFormsData.FormRuleInputData.formid = uxEvalResult.formId
            clientData.MirataFormsData.FormRuleInputData.formId = uxEvalResult.formId
            // Use the EventHandler class's version of executeActionOrRule() because
            // you can pass a Context object to it.
            await new EventHandler().executeActionOrRule(eieDefinition.value, uxEvalResult.context)
          } else {
            // Retrieve the Embedded Integration Event definition from the Mirata
            // OData data stores. Note that all objects are stringified when
            // stored in an OData entity set.
            const eie = await this.getIntegrationEvent(eieData.updateName)
            eieDefinition = JSON.parse(eie.definition)

            if (eieDefinition.key === "action" && eieDefinition.value) {
              if (eieData.fields) {
                // MDK Action parameters exist, so define an "Action Data" object
                // that contains the Action name (and full metadata path) and a
                // sub-object that contains the Action's parameters.
                const actionData: ActionData = {
                  Name: eieDefinition.value,
                  Properties: {}
                }
                for (const field of eieData.fields) {
                  actionData.Properties[field.key] = field.value
                }
                await this.executeAction(actionData)
              } else {
                // The MDK Action does not have any parameters defined, so execute
                // the Action using its name reference (and full metadata path)
                await this.executeAction(eieDefinition.value)
              }
            } else if (eieDefinition.key === "rule" && eieDefinition.value) {
              // If one or more Input Data fields/values are present, stage them
              // in the Mirata portion of the global Client Data object so that
              // the rule about to be invoked can access them.
              this._mirataFormsClientData.FormRuleInputData = {}
              if (eieData.fields) {
                for (const field of eieData.fields) {
                  this._mirataFormsClientData.FormRuleInputData[field.key] = field.value
                }
              }
              await this.executeActionOrRule(eieDefinition.value)
            } else {
              throw new Error("Invalid Embedded Integration Event")
            }
            // eslint-disable-next-line @typescript-eslint/no-floating-promises
            this.logInfo(`Mirata Ext Control executed MDK ${eieDefinition.key} '${eieDefinition.value}'`)
          }
        } catch (error) {
          const component = "Form transition completion (integration action)"
          let eieErrorData = { id: eieData.updateName }
          if (eieDefinition) {
            eieErrorData = { ...eieErrorData, ...eieDefinition }
          }
          // If there is more than one error while processing a transition,
          // only notify the user once (but log all occurrences)
          if (!errorHasOccurred) {
            await this.errorHandler(
              error,
              ErrorClass.nonFatal,
              this.getErrorData(ErrorMessage.transition, { component, mdkInfo: { errorData: { integrationActionData: eieErrorData } } })
            )
            errorHasOccurred = true
          } else {
            await this.errorHandler(
              error,
              ErrorClass.logOnly,
              this.getErrorData(ErrorMessage.transition, { component, mdkInfo: { errorData: { integrationActionData: eieErrorData } } })
            )
          }
        }
      }
    }

    const responseData = errorHasOccurred ? CompleteTransitionResult.Failed : CompleteTransitionResult.Completed
    this._messageBridge.sendResponse(new TransitionCompletedResponseMessage(request, responseData))
  }

  /**
   * Redisplays the current form. This is done to change the "locked/unlocked"
   * (i.e.- read-only/editable) status of the form
   *
   * @param {boolean} isLocked boolean true if the form should be displayed in
   *    locked (read-only) mode; boolean false if the form should be displayed
   *    in unlocked (editable) mode
   * @returns {void}
   */
  private redisplayForm(isLocked: boolean): void {
    this._webViewInterface.callJSFunction(
      "MirataRenderer.redisplayForm",
      [isLocked],
      undefined,
      // Note: the callJSFunction() signature expects the success and error
      // callback functions to have a 'void' return type. The error callback
      // function provided here returns 'Promise<void>'. This does cause a
      // runtime issue because nothing awaits the return of this callback
      // function.
      // eslint-disable-next-line @typescript-eslint/no-misused-promises
      this.handleRedisplayFormError.bind(this)
    )
  }

  /**
   * Callback function called when an error is thrown during the execution of
   * the "redisplayForm()" function executing in the webview
   * @param {unknown} err error information
   * @returns {Promise<void>}
   */
  private async handleRedisplayFormError(err: unknown): Promise<void> {
    const error = err instanceof Error ? err : typeof err === "string" ? new Error(err) : new Error(`Caught a non-error: ${JSON.stringify(err)}`)
    const component = "Form redisplay based for lock status change"
    await this.errorHandler(error, ErrorClass.fatal, this.getErrorData(ErrorMessage.form, { component }))
  }

  /**
   * Given assignment information from form submission data, determines if the current
   * user is assigned to the form
   * @param {APIFormInstanceAssignment | undefined} assignment the submission assignment
   * @returns {boolean} returns true if the current user is assigned to the form based
   *    on the assignment information provided; otherwise returns false
   */
  private isAssignedToUser(assignment: APIFormInstanceAssignment | undefined): boolean {
    // Is there any assignment yet?
    if (!assignment) {
      return false
    }

    const userId = this._formUser.id
    const groupIdList = this._formUser.groupIds

    // Is the current user in the list of assigned users?
    if (assignment.userIdList.includes(userId)) {
      return true
    }

    // Are any of the assigned groups one that the current user belongs to?
    return assignment.groupIdList.some(assignedGroupId => groupIdList.includes(assignedGroupId))
  }

  /**
   * Callback function for responding to "GetPhoto" requests received from the
   * Forms Renderer running in the {N} webview.  A message containing the
   * photo data will be emitted back to the webview.
   * @param {PhotoRequestMessage} request event notification message
   * @returns {Promise<void>}
   */
  private async handleGetPhoto(request: PhotoRequestMessage): Promise<void> {
    let beforePic = true
    try {
      const maxSize = request.data
      // Make sure the current device has available camera hardware
      if (!CameraInterface.isAvailable()) {
        throw new Error("Access to the camera is not currently available")
      }

      // Ask the user to grant permission to access the camera hardware
      // (but only if permission has not already been granted)
      try {
        await CameraInterface.requestCameraPermissions()
      } catch {
        throw new Error("Permission to access the camera was denied")
      }

      // Camera configuration
      const cameraOptions: CameraInterface.CameraOptions = {
        keepAspectRatio: true,
        saveToGallery: false,
        cameraFacing: "rear"
      }

      // Take the picture
      const imageAsset: ImageAsset = await CameraInterface.takePicture(cameraOptions)
      beforePic = false

      // Convert the selected image to a data URL containing a Base64-encoded
      // version of the image data and reduce the size of the image (in bytes)
      // to meet the "max size" option (if defined)
      const dataUrl = await this.getImageDataUrl(imageAsset, maxSize)

      // Emit the response message to the renderer via the {N} webview interface
      this._messageBridge.sendResponse(new PhotoResponseMessage(request, dataUrl))
    } catch (e) {
      const component = "Native photo request"
      const userErrorMessage: ErrorMessage = beforePic ? ErrorMessage.camera : ErrorMessage.photo
      const error = await this.errorHandler(e, ErrorClass.nonFatal, this.getErrorData(userErrorMessage, { component }))
      this._messageBridge.sendResponse(new PhotoResponseMessage(request, error))
    }
  }

  /**
   * Callback function for responding to "GetNativeImage" requests received from
   * the Forms Renderer running in the {N} webview.  A message containing the
   * image data will be emitted back to the webview.
   * @param {NativeImageRequestMessage} request event notification message
   * @returns {Promise<void>}
   */
  private async handleGetNativeImage(request: NativeImageRequestMessage): Promise<void> {
    const options: PickMediaOptions = request.data
    let component = "initialization"
    let cancelledByUser = false
    try {
      const imagePicker = ImagePicker.create(
        {
          // Specifies if a single image or multiple images can be selected/returned
          mode: options.allowsMultiple ? "multiple" : "single",
          // Allow only image (and not video) files to be selected
          mediaType: ImagePicker.ImagePickerMediaType.Image
        },
        this.view()
      )

      // Ask the user to grant permission to access the device's image
      // gallery (but only if permission has not already been granted)
      component = "authorization"
      try {
        await imagePicker.authorize()
      } catch (error) {
        throw new Error("Permission to access device image files was denied")
      }

      component = "selection"
      let images: Array<ImageAsset>
      try {
        images = await imagePicker.present()
      } catch {
        cancelledByUser = true
        throw new Error("Image selection was cancelled by the user")
      }

      component = "processing"
      const imageDataUrls = new Array<string>()
      for (const imageAsset of images) {
        // Convert the selected image to a data URL containing a Base64-encoded
        // version of the image data and reduce the size of the image (in bytes)
        // to meet the "max size" option (if defined)
        const dataUrl = await this.getImageDataUrl(imageAsset, options.maxSize)
        imageDataUrls.push(dataUrl)
      }

      // Emit the response message to the renderer via the {N} webview interface
      this._messageBridge.sendResponse(new NativeImageResponseMessage(request, imageDataUrls))
    } catch (e) {
      let error
      if (!cancelledByUser) {
        // Log the error only if it's not due to the user canceling the native image
        // selection app
        component = `Native image request: ${component}`
        // The errorHandler() method always returns an Error object even if "e" is not one
        error = await this.errorHandler(e, ErrorClass.nonFatal, this.getErrorData(ErrorMessage.nativeImage, { component }))
      } else {
        // The user canceled the native image selection app, and in this scenario,
        // "e" will be an Error object
        error = e
      }
      this._messageBridge.sendResponse(new NativeImageResponseMessage(request, error))
    }
  }

  /**
   * Callback function for responding to "GetImage" requests received from the
   * Forms Renderer running in the {N} webview.  A message containing the
   * image data will be emitted back to the webview.
   * @param {MirataImageRequestMessage} request event notification message
   * @returns {Promise<void>}
   */
  private async handleGetMirataImage(request: MirataImageRequestMessage): Promise<void> {
    const imageId = request.data

    try {
      // Get the image type, and at the same time, ensure that the Image record
      // exists in the OData Images data store
      let imageType: string
      const entitySet = "Images"
      const readLink = `${entitySet}(id='${imageId}')`
      try {
        const queryResult = await this.controlProxy.read(this._inputParameters.formService, readLink, ["imageType"])
        imageType = queryResult?.getItem(0).imageType
      } catch {
        // When a read link is used to query an entity set, and the requested
        // entity is not found, the read() function throws with a generic
        // "The requested resource could not be found" exception. Rethrow the
        // exception with a more descriptive and specific error message.
        throw new Error(`Mirata Image with ID '${imageId}' was not found`)
      }

      // Get the binary image data from the OData Image data store
      const actionData = {
        Name: this._inputParameters.formImageDataAction,
        Properties: {
          Target: {
            EntitySet: entitySet,
            ReadLink: readLink
          }
        }
      }
      const image = await this.executeAction(actionData)

      // Convert the binary image data to a base64-encoded string
      let base64ImageData: string
      // We need to "go native" to base64-encode the binary image data
      if (Application.ios) {
        // On the iOS platform, image.data is an NSData object
        base64ImageData = image.data.base64EncodedStringWithOptions(0)
      } else {
        // On the Android platform, image.data is an byte array
        base64ImageData = android.util.Base64.encodeToString(image.data, android.util.Base64.DEFAULT)
      }

      // Finally, wrap the base64-encoded image data as a "data URI" and return
      // it to the engine code executing within the {N} webview
      const imageDataUrl = `data:${imageType};base64,${base64ImageData}`
      this._messageBridge.sendResponse(new MirataImageResponseMessage(request, imageDataUrl))
    } catch (e) {
      const component = "Mirata image request"
      const error = await this.errorHandler(e, ErrorClass.nonFatal, this.getErrorData(ErrorMessage.mirataImage, { component, imageId }))
      this._messageBridge.sendResponse(new MirataImageResponseMessage(request, error))
    }
  }

  /**
   * Callback function for responding to "GetSubmissionImage" requests received
   * from the Forms Engine running in the {N} webview. A message containing
   * the image data will be emitted back to the webview.
   * @param {SubmissionImageRequestMessage} request event notification message
   *    and image ID of the sumbission image to return
   * @returns {Promise<void>}
   */
  private async handleGetSubmissionImage(request: SubmissionImageRequestMessage): Promise<void> {
    const submissionId = request.data.submissionId
    const imageId = request.data.imageId
    try {
      // First check if the requested image resides in the entity set that
      // stores submission images that were added to the submission on the
      // mobile device (i.e.- the "client") since the sync session was
      // performed. If found, the image is already in the Base64-encoded
      // data URL format, so return it "as-is".
      let entitySet = "SubmissionImagesClient"
      // Note: when a entity "read link" is used to query an entity set, and
      // the requested entity does not exist, an exception is thrown ("The
      // requested resource could not be found"). A filter-based query option
      // is used here instead, which does not throw when a qualifying entity
      // is not found.
      const queryOptions = `$filter=submissionId eq '${submissionId}' and imageId eq '${imageId}'`
      let queryResult = await this.controlProxy.read(this._inputParameters.formService, entitySet, ["dataURL"], queryOptions)
      if (queryResult?.getItem(0)) {
        const dataUrl = queryResult.getItem(0).dataURL
        this._messageBridge.sendResponse(new SubmissionImageResponseMessage(request, dataUrl))
        return
      }

      // If we get here, the requested image is embedded in a submission that
      // was received from the Mirata backend during the last synchronization
      // session, and has yet to be (optionally) replaced by a new image. This
      // class of images are stored in the "SubmissionImages" entity set in
      // binary format.
      entitySet = "SubmissionImages"

      // First, get the image type from the submission image metadata, and at
      // the same time, ensure that the SubmissionImage record exists in the
      // entity set.
      const readLink = `SubmissionImages(submissionId='${submissionId}', imageId='${imageId}')`
      try {
        queryResult = await this.controlProxy.read(this._inputParameters.formService, readLink, ["contentType"])
      } catch {
        // When a read link is used to query an entity set, and the requested
        // entity is not found, the read() function throws with a generic
        // "The requested resource could not be found" exception. Rethrow the
        // exception with a more descriptive and specific error message.
        throw new Error(`Submission Image with submissionId '${submissionId}' and imageId '${imageId}' was not found`)
      }
      const imageType = queryResult?.getItem(0).contentType

      // Get the binary image data from the "SubmissionImage" entity set.
      const actionData = {
        Name: this._inputParameters.formSubmissionImageDataAction,
        Properties: {
          Target: {
            ReadLink: readLink,
            EntitySet: entitySet
          }
        }
      }
      const submissionImage = await this.executeAction(actionData)

      // Convert the binary image data to a base64-encoded string.
      let base64ImageData: string
      // We need to "go native" to base64-encode the binary image data
      if (Application.ios) {
        // On the iOS platform, submissionImage.data is an NSData object
        base64ImageData = submissionImage.data.base64EncodedStringWithOptions(0)
      } else {
        // On the Android platform, submissionImage.data is an byte array
        base64ImageData = android.util.Base64.encodeToString(submissionImage.data, android.util.Base64.DEFAULT)
      }
      if (!base64ImageData) {
        throw new Error(`Submission image with submission ID '${submissionId}' and image ID '${imageId}' was not found`)
      }

      // Finally, wrap the base64-encoded image data as a "data URL" and return
      // it to the engine code executing within the {N} webview
      const imageDataUrl = `data:${imageType};base64,${base64ImageData}`
      this._messageBridge.sendResponse(new SubmissionImageResponseMessage(request, imageDataUrl))
    } catch (e) {
      const component = "Mirata submission image request"
      const error = await this.errorHandler(e, ErrorClass.nonFatal, this.getErrorData(ErrorMessage.submissionImage, { component, submissionId, imageId }))
      this._messageBridge.sendResponse(new SubmissionImageResponseMessage(request, error))
    }
  }

  /**
   * Callback function for responding to "getDataTableData" requests received
   * from the Forms Renderer running in the {N} webview.  A message containing
   * the Data Table data will be emitted back to the webview.
   * @param {DataTableDataRequestMessage} request event notification message
   * @returns {Promise<void>}
   */
  private async handleGetDataTableData(request: DataTableDataRequestMessage): Promise<void> {
    let filter: string
    let component = "Query master record"
    // The Data Table ID or Name whose data is being requested
    const idOrName = request.data
    // The object that will emitted back to the engine container instance
    // running in the {N} webview
    const dataTableData: DataTableFromEngineContainer = {
      name: idOrName,
      items: []
    }
    try {
      // First try to retrieve the table by ID, and if we find it like that, we are done
      filter = `$filter=id eq '${idOrName}'`
      let queryResultsFormDataTableMasterData = (await this.controlProxy.read(
        this._inputParameters.formService,
        "DataTableMasters",
        ["id"],
        filter
      )) as ObservableArray<FormDataTableMasterData>

      if (!queryResultsFormDataTableMasterData || queryResultsFormDataTableMasterData.length === 0) {
        // Not found by ID, will try to get it by Name next ...
        filter = `$filter=name eq '${idOrName}'`
        queryResultsFormDataTableMasterData = (await this.controlProxy.read(
          this._inputParameters.formService,
          "DataTableMasters",
          ["id"],
          filter
        )) as ObservableArray<FormDataTableMasterData>

        if (!queryResultsFormDataTableMasterData || queryResultsFormDataTableMasterData.length === 0) {
          // Report the error and return a response with no Data Table data
          const error = new Error(`Master record for data table '${idOrName}' not found`)
          component = `Data table request: ${component}`
          const errorData: Partial<LogContextData> = filter.includes("id eq") ? { dataTableId: idOrName } : { dataTableName: idOrName }
          errorData.component = component
          await this.errorHandler(error, ErrorClass.nonFatal, this.getErrorData(ErrorMessage.form, errorData))
          this._messageBridge.sendResponse(new DataTableDataResponseMessage(request, dataTableData))
          return
        }
      }

      // Retrieve all Data Table records based on the Data Table ID
      component = "Query table data"
      const dataTableId: string = queryResultsFormDataTableMasterData.getItem(0).id
      filter = `$filter=dataTableId eq '${dataTableId}'`
      const queryResultsFormDataTableData = (await this.controlProxy.read(
        this._inputParameters.formService,
        "DataTableData",
        ["key", "value"],
        filter
      )) as ObservableArray<FormDataTableData>

      if (!queryResultsFormDataTableData || queryResultsFormDataTableData.length === 0) {
        // The data table is empty
        this._messageBridge.sendResponse(new DataTableDataResponseMessage(request, dataTableData))
        return
      }

      // Loop over the Data Table record result set and transform the data into
      // the format the engine requires.  Note that the Data Table "value"
      // object-based data was "stringified" by the FOIL application because
      // OData does not support storage or transmission of JSON objects.
      component = "Transform table data"
      const dataTableItems: Array<DataTableEntryFromEngineContainer> = []
      let record: FormDataTableData
      while ((record = queryResultsFormDataTableData.shift())) {
        dataTableItems.push({
          key: record.key,
          value: JSON.parse(record.value)
        })
      }

      // Give the engine what it wants!
      dataTableData.items = dataTableItems
      this._messageBridge.sendResponse(new DataTableDataResponseMessage(request, dataTableData))
    } catch (error) {
      component = `Data table request: ${component}`
      const errorData: Partial<LogContextData> = filter.includes("id eq") ? { dataTableId: idOrName } : { dataTableName: idOrName }
      errorData.component = component
      await this.errorHandler(error, ErrorClass.nonFatal, this.getErrorData(ErrorMessage.form, errorData))
      this._messageBridge.sendResponse(new DataTableDataResponseMessage(request, error, true))
    }
  }

  /**
   * Callback function for responding to "getLocationData" requests received
   * from the Forms Renderer running in the {N} webview.  A message containing
   * the current Location data will be emitted back to the webview.
   * @param {LocationDataRequestMessage} request event notification message
   * @returns {Promise<void>}
   */
  private async handleGetLocationData(request: LocationDataRequestMessage): Promise<void> {
    const options: LocationDetectionType = request.data
    let noLocationDataReason: string
    try {
      // Transform the Mirata Location data options object to be compatible
      // with the {N} Geolocation Control
      const locationDataOptions = {
        desiredAccuracy: options.enableHighAccuracy ? CoreTypes.Accuracy.high : this._locationMaxHortizontalError,
        maximumAge: options.maximumAge,
        timeout: options.timeout
      }

      if (this._previousLocationData) {
        // If we have Location data from a previous read available, determine
        // if it is still valid.  If so, return the saved Location Data.
        // Otherwise, obtain a new Location data read.
        try {
          // validateLocationData() will throw an exception if the Location
          // data received is not valid
          this.validateLocationData(this._previousLocationData, locationDataOptions)
          const locationDataResponse: LocationType = {
            latitude: this._previousLocationData.latitude,
            longitude: this._previousLocationData.longitude
          }
          // Send the Location data to the Mirata Location Control via the
          // webview bridge
          this._messageBridge.sendResponse(new LocationDataResponseMessage(request, locationDataResponse))
          return
        } catch (error) {
          // The Location data received is either too old or not accurate enough,
          // so continue execution and obtain a new Location Data read.
          this._previousLocationData = undefined
        }
      }

      const isLocationServicesEnabled = await geolocation.isEnabled()
      if (!isLocationServicesEnabled) {
        // geolocation.isEnabled() returning boolean false implies one of four
        // possible scenarios...
        // 1) Location services are not available on the device
        // 2) Location services are not currently enabled
        // 3) Access to location services has not yet been been granted to this
        //    application by the user
        // 4) Access to location services has granted, but the application must
        //    request permission each time it requires access to location services
        try {
          // The following call will prompt the user to grant the application the
          // needed permission to access Location Services, but only if needed.
          // The first boolean parameter specifies if background access to
          // Location Services is required.  Enabling this option comes with
          // additional overhead in terms of app configuration and permissions.
          // Since the Mirata Location Control will only request data as a result
          // of direct user interaction with a Mirata Form, the app is guaranteed
          // to be in the foreground when the request occurs.  Therefore,
          // background access to Location Services is not required.  When the
          // second boolean parameter is set to true, and application access to
          // Location Services has been either intially or explicitly denied, the
          // device's "Settings" app will be invoked with the application's
          // configuration settings page presented (as a convenience) so that the
          // user can grant access to Location Services to this application.  The
          // application settings page will also be displayed if Location Services
          // are disabled.
          await geolocation.enableLocationRequest(false, true)
        } catch (error) {
          if (!error) {
            // An undefined exception imples that Location Services are not enabled,
            // or more uncommonly, that the device is not equipped with GPS receiver
            // hardware.
            noLocationDataReason = `Location Services are not enabled or are not available on this device`
          } else {
            // The user explicitly denied this application's access to Location
            // Services
            noLocationDataReason = "Permission to access Location Services was not granted: "
            noLocationDataReason += error.message
          }
          throw error
        }
      }

      const locationData: geolocation.Location = await geolocation.getCurrentLocation(locationDataOptions)
      if (locationData) {
        try {
          // validateLocationData() will throw an exception if the Location
          // data received is not valid
          this.validateLocationData(locationData, locationDataOptions)
          const locationDataResponse: LocationType = {
            latitude: locationData.latitude,
            longitude: locationData.longitude
          }
          // Send the Location data to the Mirata Location Control via the
          // webview bridge
          this._messageBridge.sendResponse(new LocationDataResponseMessage(request, locationDataResponse))
          this._previousLocationData = locationData
          return
        } catch (error) {
          // The Location data received is either too old or not accurate enough
          noLocationDataReason = error.message
        }
      } else {
        // If no Location data is returned, then the timeout period elapsed
        // before current Location data was obtained
        noLocationDataReason = "Location data is not currently available"
        throw new Error(noLocationDataReason)
      }
    } catch (e) {
      const component = "Location data request"
      const error = await this.errorHandler(
        e,
        ErrorClass.nonFatal,
        this.getErrorData(ErrorMessage.locationData, { component, mdkInfo: { errorData: { noLocationDataReason } } })
      )
      this._messageBridge.sendResponse(new LocationDataResponseMessage(request, error))
    }
  }

  /**
   * Callback function for responding to "openUrlRequest" requests received
   * from the Forms Renderer running in the {N} webview.  A {N} utility
   * function is called to submit the URL to the operating system to be
   * processed.  A boolean value is returned representing if the operation
   * was successful (true) or not (false).  Note that a success value does
   * not imply that the provided URL was successfully navigated to.  Rather,
   * it implies that the scheme of the provided URI 1) had an application
   * registered with the operating system to process it, and 2) that
   * application was successfully invoked and provided the URI to process.
   *
   * @param {OpenUrlRequestMessage} request event notification message
   * @returns {Promise<void>}
   */
  private async handleOpenUrlRequest(request: OpenUrlRequestMessage): Promise<void> {
    const openUrlRequest: OpenUrlRequest = request.data
    let url = openUrlRequest.url
    let params = ""
    try {
      if (openUrlRequest.params) {
        for (const [key, value] of Object.entries(openUrlRequest.params)) {
          // eslint-disable-next-line @typescript-eslint/no-base-to-string
          params += (params ? "&" : "?") + `${key}=${value}`
        }
      }

      url = encodeURI(url + params)
      const result = Utils.openUrl(url)
      if (result) {
        this._messageBridge.sendResponse(new OpenUrlResponseMessage(request, undefined))
      } else {
        throw new Error("Attempt to open URL failed")
      }
    } catch (e) {
      const component = "Open URL request"
      const error = await this.errorHandler(
        e,
        ErrorClass.nonFatal,
        this.getErrorData(ErrorMessage.website, { component, mdkInfo: { errorData: { url: openUrlRequest.url, urlParameters: params } } })
      )
      this._messageBridge.sendResponse(new OpenUrlResponseMessage(request, error))
    }
  }

  /**
   * Callback function for responding to "dataMappingValueRequest" requests
   * received from the Forms Engine running in the {N} webview. A message
   * containing the resolved value of the data mapping request is emitted
   * back to the webview.
   * @param {DataMappingValueRequestMessage} request event notification message
   * @returns {Promise<void>}
   */
  private async handleDataMappingValueRequest(request: DataMappingValueRequestMessage): Promise<void> {
    const dataMappingRequest: DataMappingRequest = request.data
    // First, we try to find the mapping definition
    const formDataMapping: FormDataMapping = new FormDataMapping(this.context, this._inputParameters.formService)
    try {
      const result = await formDataMapping.getDataMappingValue(dataMappingRequest.mappingId)
      this._messageBridge.sendResponse(new DataMappingValueResponseMessage(request, result))
    } catch (e) {
      const component = "Data mapping value request"
      // Only log this error. The renderer will throw a resulting error that
      // will be processed as a fatal error.
      const error = await this.errorHandler(
        e,
        ErrorClass.logOnly,
        this.getErrorData(ErrorMessage.form, {
          component,
          mdkInfo: { errorData: { mappingId: dataMappingRequest.mappingId, mappingType: dataMappingRequest.type } }
        })
      )
      this._messageBridge.sendResponse(new DataMappingValueResponseMessage(request, error))
    }
  }

  /**
   * Callback function for DOM/Window JavaScript-based "alert" calls that are
   * captured in the {N} webview and emitted via the webview interface to be
   * process here.
   * @param {AlertMessage} message the event notification message
   * @returns {void}
   */
  public handleAlertWindowMessage(message: AlertMessage): void {
    // Output the received message to the console with "error" status. It
    // is not possible to attach a debugger to the Mirata engine/renderer
    // logic running in the NativeScript webview managed by the Mirata MDK
    // extension control. To help facilitate debugging of engine/renderer
    // logic running the MDK platform, JavaScript alert() statements
    // that output debugging information can be embedded in the
    // engine/renderer logic, and the text of those alert statements will
    // be received here. These messages should not be logged using the MDK
    // logging facility.
    console.error(`Mirata Forms WebView Alert: ${message.data}`)
  }

  /**
   * Callback function for DOM/Window JavaScript-based "console" calls that are
   * captured in the {N} webview and emitted via the webview interface to be
   * process here.
   * @param {ConsoleMessage} message the event notification message
   * @returns {Promise<void>}
   */
  public async handleConsoleWindowMessage(message: ConsoleMessage): Promise<void> {
    if (message.data.level === "error") {
      // Log the error with the MDK logging facility
      const result = await this._logger.log(`Mirata Forms WebView Error: ${message.data.message}`, "Error")
      // Output the message to the console
      console.error(`Mirata Forms WebView Error: ${message.data.message}`)
    } else {
      // Output the message to the console only. These are meant to be
      // informational and progress messages and should not be output
      // using the MDK logging facility.
      console.log(`Mirata Forms WebView Log: ${message.data.message}`)
    }
  }

  /**
   * Callback function for DOM/Window "onerror" events that are captured in the
   * {N} webview and emitted via the webview interface to be process here.
   * @param {MirataRequestMessage<EmittableError>} message the error notification message
   * @returns {Promise<void>}
   */
  public async handleOnErrorWindowMessage(message: OnErrorMessage): Promise<void> {
    const msg = message.data.event
    const source = message.data.source
    const lineno = message.data.lineno
    const colno = message.data.colno
    const error = message.data.error
    // Log the error information using the MDK logging factility, output
    // the error to the console and create a Mirata LogInfo record.
    const component = "Unhandled webview error"
    if (error) {
      const err = new EmitError(error).error
      const errorInfo = `Mirata Forms WebView Error: ${msg}; [${lineno}:${colno}] @ ${source} ${err ? "| Error: " + JSON.stringify(err) : ""}`
      await this.errorHandler(err, ErrorClass.logOnly, this.getErrorData(undefined, { component, mdkInfo: { errorInfo } }))
    } else {
      const err = new Error("Unexpected webview error")
      const errorInfo = `Mirata Forms WebView Error: ${msg}; [${lineno}:${colno}] @ ${source}`
      await this.errorHandler(err, ErrorClass.logOnly, this.getErrorData(undefined, { component, mdkInfo: { errorInfo } }))
    }
  }

  /**
   * Callback function for processing "Form Transition Error" event notifications
   * received from the Forms Renderer instance running in the {N} webview.
   * @param {TransitionError} message the error notification message
   * @returns {Promise<void>}
   */
  public async handleFormTransitionError(message: TransitionError): Promise<void> {
    const error = new EmitError(message.data).error
    // Notify the user with the same message the Forms Inbox uses in the same scenario
    const component = "Form transition error (renderer)"
    await this.errorHandler(error, ErrorClass.nonFatal, this.getErrorData(ErrorMessage.transition, { component }))
  }

  /**
   * Callback function for processing "Invalid Form Field(s)" event notifications when
   * attempting to complete a transition, which are received from the Forms Renderer
   * instance running in the {N} webview.
   * @param {TransitionInvalidFormFieldError} message the error notification message
   * @returns {Promise<void>}
   */
  public async handleInvalidFormFieldTransitionError(message: TransitionInvalidFormFieldError): Promise<void> {
    // The error object's "message" property contains all the invalid field details
    const error = new EmitError(message.data).error
    // Notify the user with the same message the Forms Inbox uses in the same scenario
    const component = "Form transition error (invalid form fields)"
    await this.errorHandler(error, ErrorClass.notifyOnly, this.getErrorData(undefined, { component }), ErrorMessage.invalidFormFields)
  }

  /**
   * Callback function for processing "Invalid Transition Dialog Field(s)" event
   * notifications when attempting to complete a transition, which are received
   * from the Forms Renderer instance running in the {N} webview.
   * @param {TransitionInvalidDialogFieldError} message the error notification message
   * @returns {Promise<void>}
   */
  public async handleInvalidDialogFieldTransitionError(message: TransitionInvalidDialogFieldError): Promise<void> {
    // The error object's "message" property contains all the invalid field details
    const error = new EmitError(message.data).error
    // Notify the user with the same message the Forms Inbox uses in the same scenario
    const component = "Form transition error (invalid dialog fields)"
    await this.errorHandler(error, ErrorClass.notifyOnly, this.getErrorData(undefined, { component }), ErrorMessage.invalidDialogFields)
  }

  /**
   * Callback function for processing notifications of unexpected error events
   * received from the Forms Engine Container instance running in the {N} webview.
   * @param {EngineContainerError} message the error notification message
   * @returns {Promise<void>}
   */
  public async handleEngineContainerError(message: EngineContainerError): Promise<void> {
    const error = new EmitError(message.data).error
    // Notify the user with the same message the Forms Inbox uses in the same scenario
    const component = "MDK Engine Container error"
    await this.errorHandler(error, ErrorClass.nonFatal, this.getErrorData(ErrorMessage.form, { component }))
  }

  /**
   * Callback function for processing notifications of renderer callback processing
   * errors received from the {N} webview.
   * @param {RendererCallbackError} message the error notification message
   * @returns {Promise<void>}
   */
  public async handleRendererCallbackError(message: RendererCallbackError): Promise<void> {
    const error = new EmitError(message.data.error).error
    let logContextData: Partial<LogContextData> = {}
    if (message.data.localContext) {
      logContextData = message.data.localContext as Partial<LogContextData>
    }
    // Notify the user with the same message the Forms Inbox uses in the same scenario
    logContextData.component = "Renderer Callback error"
    await this.errorHandler(error, ErrorClass.nonFatal, this.getErrorData(ErrorMessage.form, logContextData))
  }

  /**
   * Returns the form definition metadata of the form specified by the "formId"
   * parameter passed to the Mirata MDK extension control.
   * @returns {Promise<FormDefinition>}
   */
  public async getFormDefinition(): Promise<ODataFormDefinitionMeta> {
    const formId = this._inputParameters.formId
    const filter = `$filter=id eq '${formId}'&$orderby=version desc&$top=1`
    const definitionQueryResult = await this.controlProxy.read(this._inputParameters.formService, "Definitions", [], filter)
    if (!definitionQueryResult || definitionQueryResult.length === 0) {
      throw new Error(`Form definition with ID '${formId}' was not found.`)
    }
    const formMetadata = definitionQueryResult.getItem(0)
    return formMetadata
  }

  /**
   * If a previous form submission exists for the form in context, returns the
   * form data from the submission in the requested format. If a previous form
   * submission does not exist, undefined is returned.
   * @param {FormDataFormat} format the format of the returned form data
   *    (an object or a stringified object)
   * @returns {Promise<Record<string, unknown> | string | undefined>}
   */
  public async getFormDataFromPreviousSubmission(format: FormDataFormat): Promise<Record<string, unknown> | string | undefined> {
    const oDataQueryResult = await this.controlProxy.read(
      this._inputParameters.formService,
      "Submissions",
      [],
      this._inputParameters.formSubmissionQueryOptions
    )
    if (oDataQueryResult && oDataQueryResult.getItem(0)) {
      const formDataAsString = oDataQueryResult.getItem(0).submission
      return format === FormDataFormat.string ? formDataAsString : JSON.parse(formDataAsString)
    }
    return undefined
  }

  /**
   * Return the Integration Event for the ID passed. The returned
   * definition will specify an MDK Action or Rule to be executed.
   * @param {string} id the ID of the Integration Event to query and return
   * @returns {Promise<IntegrationEventData>} the Integration Event defintion
   */
  private async getIntegrationEvent(id: string): Promise<IntegrationEventData> {
    const definitionQueryResult = await this.controlProxy.read(this._inputParameters.formService, "Events", [], `$filter=id eq '${id}'`)
    // There should be one and only one match
    if (definitionQueryResult?.length === 1) {
      return definitionQueryResult.getItem(0)
    } else {
      throw new Error(`Mirata Integration Action definition with ID '${id}' not found`)
    }
  }

  /**
   * Given a {N} ImageAsset object, determines the MIME type that reflects how
   * the resulting image will be encoded (currently, either using JPEG or PNG)
   * before being provided to Mirata renderer.
   */
  private async getImageDataUrl(imageAsset: ImageAsset, maxSize: number | undefined): Promise<string> {
    // Property ImageAsset.ios is undefined when the source of the ImageAsset
    // object is the native camera app, but is populated when the source is the
    // {N} ImagePicker plugin
    if (imageAsset.ios) {
      // Prevent auto-scaling the image's size/pixel density (based the current
      // device's screen size/pixel density) when the {N} ImageSource object is
      // obtained from ImageAsset object.
      imageAsset.options.width = imageAsset.ios.pixelWidth
      imageAsset.options.height = imageAsset.ios.pixelHeight
      imageAsset.options.autoScaleFactor = false
      imageAsset.options.keepAspectRatio = false
    } else {
      // On the Android platform, ImageAsset.android is populated with an image
      // URI
      imageAsset.options.autoScaleFactor = false
      imageAsset.options.keepAspectRatio = true
    }

    // Create an ImageSource object for the selected image from the ImageAsset
    // object
    let imageSource: ImageSource = await ImageSource.fromAsset(imageAsset)
    // The quality reduction factor is related to the amount of binary
    // image data compression that is applied.
    let qualityReductionFactor = 90
    // Note: testing revealed that when "png" was the encoding option provided
    // to the ImageSource object, the image quality factor had no effect on the
    // resulting (byte) size of the image. Therefore "jpeg" encoding (the only
    // other option) is used. However, thisimplies that if the original image
    // was PNG-encoded with background transparecy (i.e.- has an "alpha
    // channel"), the transparency will be lost when the coversion to JPEG-
    // encoding occurs. Therefore, if a PNG-encoded image must retain its
    // original encoding, the "max size" parameter must be set large enough
    // such that the image will not undergo the upcoming compression-related
    // logic.
    const imageFilePath = path.join(knownFolders.temp().path, Date.now().valueOf().toString() + ".jpeg")

    if (maxSize) {
      // The "max size" option is defined for the image, which is defined
      // in (decimal) megabytes. First covert the max size to bytes.
      const maxImageSize = maxSize * 1024 * 1024
      // Determine the current size in bytes of the image. Unfortunately, the
      // only means to do this given a {N} ImageSource object (and without
      // writing native logic) is to generate an image file using it as a
      // the data source, then retrieve the size of the file in bytes.
      if (!imageSource.saveToFile(imageFilePath, "jpeg", 100)) {
        throw new Error("Error saving image to temporary file to determine size in bytes")
      }
      const imageFile = NSFile.fromPath(imageFilePath)
      // The dimensional reduction factor will remain constant. However, the
      // dimensions of the image will be reduced in a "compound" manner because
      // the ImageSource object assumes the new image pixel dimensions once
      // they have been resized.
      const dimensionReductionFactor = 0.9
      let iteration = 1
      while (imageFile.size >= maxImageSize) {
        // First, attempt to reduce byte size of the image via reducing the
        // "quality" of the image (i.e.- increase the image's compression
        // factor).
        if (!imageSource.saveToFile(imageFilePath, "jpeg", qualityReductionFactor)) {
          throw new Error("Error saving image to temporary file to determine reduction (via quality) of size in bytes")
        }
        if (imageFile.size >= maxImageSize) {
          // If additional byte size reduction is required, try reducing the
          // image's dimensions. Note that the ImageSource's resize() method's
          // first parameter is the new value of the image's largest dimension.
          // The other image dimension decreased by the amount required to
          // maintain the image's original dimensional aspect ratio.
          imageSource = imageSource.resize(Math.round(Math.max(imageSource.height, imageSource.width) * dimensionReductionFactor), true)
          if (!imageSource.saveToFile(imageFilePath, "jpeg", qualityReductionFactor)) {
            throw new Error("Error saving image to temporary file to determine reduction (via dimensions) of size in bytes")
          }
        }
        // Reduce the quality factor for the next iteration
        qualityReductionFactor -= 5
        iteration++
      }
    }
    const base64 = imageSource.toBase64String("jpeg", qualityReductionFactor)
    return `data:image/jpeg;base64,${base64}`
  }

  /**
   * Process the input parameters passed to the Mirata MDK Extension Control by
   * the MDK application logic (see the MDK Page definition that presents the
   * Mirata MDK Extension Control). Currently, all parameters are required.
   * @param {ExtensionProperties} extensionProperties the object that holds the
   *      input parameter data
   * @returns {Promise<FormInputParameters>} an object containing the input
   *      parameter data
   */
  private async processInputParameters(extensionProperties: ExtensionProperties): Promise<FormInputParameters> {
    // Parameter that provides information about the integration application's
    // data context that existed when the Mirata MDK extension control was
    // invoked. Referenced during the creation of Mirata LogInfo records.
    const contextData: string = await this.getInputParameter("ContextData", extensionProperties)
    // Parameter that provides the unique ID of the Mirata form to display
    const formId: string = await this.getInputParameter("FormId", extensionProperties)
    // Parameter that provides the MDK action or rule to call to retrieve
    // Mirata Forms image data from the local OData data store
    const formImageDataAction: string = await this.getInputParameter("FormImageDataAction", extensionProperties)
    // Parameter the provides the MDK rule to call to create a new, or update
    // an existing, form submission in the local OData data store
    const formSave: string = await this.getInputParameter("FormSave", extensionProperties, false)
    // Parameter that provides the MDK action or rule that presents a confirmation
    // message that the form in context has been saved (i.e.- a new submission
    // entity record has been successfully created)
    const formSaveConfirm: string = await this.getInputParameter("FormSaveConfirm", extensionProperties, false)
    // Parameter that provides the Mirata Forms OData Service reference
    const formService: string = await this.getInputParameter("FormService", extensionProperties)
    // Parameter that provides the OData query options that will return the most
    // recent form submission (if any) of the type specified by the "formId"
    // parameter
    const formSubmissionQueryOptions: string = await this.getInputParameter("FormSubmissionQueryOptions", extensionProperties)
    // Parameter that provides the MDK action or rule to call to retrieve
    // Mirata submission image data from the local OData data store
    const formSubmissionImageDataAction: string = await this.getInputParameter("FormSubmissionImageDataAction", extensionProperties)
    return { contextData, formId, formImageDataAction, formSave, formSaveConfirm, formService, formSubmissionQueryOptions, formSubmissionImageDataAction }
  }

  /**
   * Validates and (if requested and needed) resolves an input parameter
   * obtained from the "extension properties" object passed to this control by
   * the MDK logic.
   * @param {string} parameterKey parameter value's object key
   * @param {ExtensionProperties} extensionProperties object that holds the
   *      input parameter data
   * @param {boolean} resolveParameter designates if the input parameter value
   *      needs to be resolved as an MDK metadata reference (either a "binding"
   *      reference, a "target path" or a "rule")
   * @returns {Promise<string>} the input parameter value
   */
  private async getInputParameter(parameterKey: string, extensionProperties: ExtensionProperties, resolveParameter = true): Promise<string> {
    if (!(parameterKey in extensionProperties) || !extensionProperties[parameterKey]) {
      throw new Error(`The key '${parameterKey}' in 'ExtensionProperties' passed to the Forms control is required.`)
    }
    let parameterValue = extensionProperties[parameterKey]
    // All parameter values are attempted to be resolved in case it is an MDK
    // metadata reference (e.g.- "binding" reference, "target path" or "rule"),
    // unless it is explicitly requested not to be attempted. The
    // "ValueResolver.canResolve()" function returns boolean false for non-MDK
    // string literals (e.g.- a Mirata Form ID), but also for MDK metadata
    // references that it cannot resolve (e.g.- service path or action path).
    // An example of a parameter value should not undergo a resolution attempt
    // is one that is known to be a rule path that is to be executed only when
    // a specific event occurs that the extention control is notified of and
    // subsequently handles (in part) by executing the rule.
    if (resolveParameter && ValueResolver.canResolve(parameterValue)) {
      parameterValue = await ValueResolver.resolveValue(parameterValue)
    }
    return parameterValue
  }

  /**
   * Returns boolean true if the Location data parameter passed meets the
   * requested accuracy and age criteria; otherwise returns boolean false
   * @param {geolocation.Location} locationData the Location data to validate
   * @param {LocationDetectionType} locationDataOptions the Location data critera
   *    parameters
   * @returns {boolean}
   * @throws {Error} when the Location data parameter passed does not meet the
   *    requested age or horizontal accuracy criteria. The text associated with
   *    the exception provides details regarding the unmet criterium.
   */
  private validateLocationData(locationData: geolocation.Location, locationDataOptions: LocationDetectionType): boolean {
    const nowTimestamp = Date.now()
    const locationTimestamp = locationData.timestamp ? locationData.timestamp.getTime() ?? 0 : 0
    const age = nowTimestamp - locationTimestamp
    const maxAge = locationDataOptions.maximumAge ?? 0
    const isValid = age < maxAge
    const horizontalError = locationData.horizontalAccuracy ?? Infinity
    const maxHorizontalError = this._locationMaxHortizontalError
    const isAccurate = horizontalError <= maxHorizontalError
    if (isValid && isAccurate) {
      return true
    }
    let errorMsg = ""
    if (!isValid) {
      errorMsg = `Location data is too old (age: ${age}ms, max age: ${maxAge}ms)`
    }
    if (!isAccurate) {
      if (errorMsg) {
        errorMsg += " and "
      } else {
        errorMsg = "Location data "
      }
      errorMsg += `is not accurate (error: +/-${Number(horizontalError).toFixed(3)}m, max error: +/-${maxHorizontalError}m)`
    }
    throw new Error(errorMsg)
  }

  /**
   * Log error information and optionally report it to the mobile user.
   *
   * The error is logged in the following ways:
   * 1) Mirata LogInfo record
   * 2) MDK Logging facility
   * 3) JavaScript console
   *
   * The specified error class determines the following functionality:
   *
   * ErrorClass.nonFatal:
   *    The mobile user is notified of the error via an error dialog
   * ErrorClass.fatal:
   *    Same as 'ErrorClass.nonFatal', except the dialog's "OK" button closes
   *    the current MDK page when pressed
   * ErrorClass.logOnly:
   *    The mobile user is not notified of the error
   *
   * Because the MDK page containing the Mirata MDK extension control is closed
   * when an 'ErrorClass.fatal' notification is acknowledged by the user, this
   * option should be used only when an error occurs during extension control
   * initialization (i.e.- leading up to the presentation of the requested
   * Mirata form).
   *
   * @param {Error | string| Record<string, unknown>} err the error information
   * @param {ErrorClass} errorClass the error class
   * @param {Partial<LogContextData>} data optional additional error data sent
   *    to the Mirata backend
   * @param {string} title optional error notification dialog title; default
   *    title is "Mirata Forms Error"; ignored when "errorClass" parameter is
   *    "ErrorClass.logOnly"
   * @returns {Promise<Error>} the error information received as a JavaScript
   *    Error object
   */
  private async errorHandler(
    err: Error | string | Record<string, unknown>,
    errorClass: ErrorClass,
    data?: Partial<LogContextData>,
    title?: string
  ): Promise<Error> {
    // Make sure the error received is an "Error" object (if not already)
    const error = err instanceof Error ? err : typeof err === "string" ? new Error(err) : new Error(`Caught a non-error: ${JSON.stringify(err)}`)

    if (errorClass !== ErrorClass.notifyOnly) {
      // Log the error using the MDK "Logger" facility and create a "LogInfo"
      // record that will be sent to the Mirata backend when the next
      // synchonization session is executed
      void this.logError(error, data)
    }

    if (errorClass !== ErrorClass.logOnly) {
      // Inform the mobile user that an error has occurred

      // The Client Data object is used to pass input parameters to the Rule that
      // displays the error dialog
      const errorInfo: ErrorInfo = (this._mirataFormsClientData.ErrorInfo = {})
      errorInfo.message = (data && data.mdkInfo && data.mdkInfo.userErrorInfo) || error.message
      // MDK rules are written in JavaScript, so no entiendo enums
      errorInfo.fatal = errorClass === ErrorClass.fatal ? true : false
      if (title) {
        errorInfo.title = title
      }
      // Notify the mobile user using a modal dialog
      await this.executeActionOrRule("/MirataFormsCoreComponents/Rules/Forms/ExtensionControlError.js")
    }
    return error
  }

  /**
   * Constructs an object for Mirata LogInfo records that contains informational
   * data common to all errors that may occur, including the requested Mirata
   * form ID and the mobile user's name and Mirata user ID.
   * @param {ErrorMessage} userErrorMessage (optional) the error text presented
   *    to the mobile user
   * @param {Partial<LogContextData>} logContextData (optional) object
   *    containing data specific to a given error
   * @returns {Partial<LogContextData>} an object containing both specific error
   *    data (optional) and data common to all error occurrences
   */
  private getErrorData(userErrorMessage?: ErrorMessage, logContextData: Partial<LogContextData> = {}): Partial<LogContextData> {
    if ("component" in logContextData) {
      logContextData.component = `MDK extension control: ${logContextData.component}`
    } else {
      logContextData.component = "MDK extension control"
    }
    logContextData.definitionId = this._inputParameters.formId
    if (!("mdkInfo" in logContextData)) {
      logContextData.mdkInfo = {}
    }
    if (userErrorMessage) {
      logContextData.mdkInfo.userErrorInfo = userErrorMessage
    }
    if (userErrorMessage && (userErrorMessage === ErrorMessage.form || userErrorMessage === ErrorMessage.formNotFound)) {
      logContextData.mdkInfo.formSubmissionQueryOptions = this._inputParameters.formSubmissionQueryOptions
    }
    logContextData.mdkInfo.integrationContextData = this._inputParameters.contextData
    return logContextData
  }

  /**
   * Report an error to the Mirata backend and log it using the MDK logging
   * facility
   * @param {Error | string| Record<string, unknown>} err the error
   * @param {Partial<LogContextData>} data supplemental error data (optional)
   * @returns {Promise<void>}
   */
  private logError(err: Error | string | Record<string, unknown>, data?: Partial<LogContextData>): Promise<void> {
    const error = err instanceof Error ? err : typeof err === "string" ? new Error(err) : new Error(`Caught a non-error: ${JSON.stringify(err)}`)
    // Pass input parameter data to the "LogError" Rule via the MDK "global"
    // Client Data object
    const logInfo: LogInfo = (this._mirataFormsClientData.LogInfo = {})
    logInfo.error = error
    logInfo.data = data
    // Create an error-class Mirata LogInfo record that is sent during mobile
    // app synchronization. Also, create an MDK log entry and write the
    // associated error text to the console.
    return void this.executeActionOrRule("/MirataFormsCoreComponents/Rules/Forms/LogError.js")
  }

  /**
   * Report an event to the Mirata backend and log it using the MDK logging
   * facility
   * @param {string} info the event description
   * @param {Partial<LogContextData>} data supplemental event data (optional)
   * @returns {Promise<void>}
   */
  private logInfo(info: string, data?: Partial<LogContextData>): Promise<void> {
    // Pass input parameter data to the "LogInfo" Rule via the MDK "global"
    // Client Data object
    const logInfo: LogInfo = (this._mirataFormsClientData.LogInfo = {})
    logInfo.info = info
    logInfo.data = data
    // Create an info-class Mirata LogInfo record that is sent during mobile
    // app synchronization. Also, create an MDK log entry and write the
    // associated error text to the console.
    return void this.executeActionOrRule("/MirataFormsCoreComponents/Rules/Forms/LogInfo.js")
  }

  /**
   * This method is intended to be called from metadata rule logic and requests
   * that the Mirata MDK Extension Control execute a pre-defined command. This
   * function returns a promise that is resolved or rejected upon completion of
   * the command's execution. Only one command can be executed at a time. A
   * promise reject is returned if this function is called when a previous
   * call's promise has yet to be fulfilled. The result of the command's
   * execution is returned via promise fulfillment.
   *
   * Note: this function must be called via the MDK ControlProxy class using...
   * <Control Proxy object> = <PageProxy object>.getControl("FormExtensionControl")
   * <Control Proxy object>._control.executeCommand()
   *
   * Use of the setValue() function to send "commands" to this control was
   * attempted. However, it was found not to be feasible to implement because
   * of inconsistent implemenations of the interface to the setValue() function
   * by the IControl and ControlProxy classes. See the setValue() function
   * header for additional details on this topic.
   *
   * @param {ExtensionControlCommand} extensionControlCommand the command to be
   *    executed; may include optional input data
   * @returns {Promise<ExtensionControlCommandResult>}
   */
  public async executeCommand(extensionControlCommand: ExtensionControlCommand): Promise<ExtensionControlCommandResult> {
    switch (extensionControlCommand.command) {
      // Metadata rule logic that handles native "back" button presses when
      // a form is displayed can send this command request to ensure form
      // data has been saved before the MDK page displaying the form is
      // dismissed.
      case ExternalCommand.saveForm:
        if (this._isUxFormDisplayed) {
          // UX forms do not generate submissions, so do not save the form data.
          return Promise.resolve({ result: ExternalCommandResult.success, data: { savePerformed: false } })
        }
        return this.handleFormSaveCommand()

      // Metadata rule logic that handles native "back" button presses when
      // a form is displayed can send this command request to ensure form
      // data has been saved before the MDK page displaying the form is
      // dismissed.
      case ExternalCommand.saveFormWithConfirmation:
        if (this._isUxFormDisplayed) {
          // UX forms do not generate submissions, so do not save the form data.
          return Promise.resolve({ result: ExternalCommandResult.success, data: { savePerformed: false } })
        }
        await this.handleFormSaveCommand()
        return this.executeActionOrRule(this._inputParameters.formSaveConfirm)

      case ExternalCommand.unlockForm:
        const isFormLocked = false
        this.redisplayForm(isFormLocked)
        this._formActionBarItems.update(isFormLocked)
        return

      default:
        // An unknown/unexpected command was received
        const error = new Error("Invalid MDK Extension Control command received")
        const component = "MDK Extension Control command execution"
        // Do not notify the user of the error because we have no idea of its
        // intented function.
        await this.errorHandler(
          error,
          ErrorClass.logOnly,
          this.getErrorData(undefined, { component, mdkInfo: { errorData: { externalCommand: extensionControlCommand.command } } })
        )
        return Promise.reject({ result: ExternalCommandResult.error, error })
    }
  }

  // This allows the executeCommand() function to be visible and called via
  // ControlProxy object instances from metadata rule logic.
  private _executeCommand = this.executeCommand
  // The "deferred promise" of the external extension control command in progress
  private _saveFormDeferredPromise: DeferredPromise<ExtensionControlCommandResult> | undefined

  /**
   * Processes the "save-form" command. Determines if the displayed form's data
   * has been modified since the last save was performed, and if so, creates
   * a new form submission record.
   * @returns {Promise<ExtensionControlCommandResult>}
   */
  private async handleFormSaveCommand(): Promise<ExtensionControlCommandResult> {
    if (this._saveFormDeferredPromise) {
      const error = new Error('Concurrent execution of "save-form" commands is not supported')
      const component = "MDK Extension Control command execution"
      await this.errorHandler(
        error,
        ErrorClass.logOnly,
        this.getErrorData(undefined, {
          component,
          mdkInfo: {
            errorData: { externalCommand: ExternalCommand.saveForm }
          }
        })
      )
      return Promise.reject({ result: ExternalCommandResult.error, error })
    }

    // We need to return a promise to caller while the "get form submission
    // data" request is being fulfilled by the engine/renderer logic currently
    // running in the webview. However, this Promise must be settled by the
    // "handleFormSaveCommandResponse" message handler. Therefore, create a
    // and return a "deferred Promise" that is persisted here and resolved
    // once the response message is received and processed.
    const promise = new Promise<ExtensionControlCommandResult>((resolve, reject) => {
      // Note: see the 'DeferredPromise' interface type definition for
      // additional information on "deferred promises".
      this._saveFormDeferredPromise = {
        promise: undefined,
        resolve,
        reject
      }
    })

    // Update the "deferred promise" object just created by the Promise's
    // executor function with a reference to the Promise object itself (now
    // that it has been instantiated)
    if (this._saveFormDeferredPromise) {
      this._saveFormDeferredPromise.promise = promise
    }

    // The FormInstance object instantiated in the webview will consume this
    // information when producing the data needed to create a form submission
    const formInstanceMetadata: APIFormInstanceMetaWithOptionals = {
      definitionId: this._currentFormDefinition.id,
      definitionVersion: this._currentFormDefinition.version,
      organizationId: this._currentFormDefinition.organizationId
    }

    // Send the message requesting form submission data to the engine/renderer
    // logic running in the webview
    this._webViewInterface.callJSFunction(
      "MirataRenderer.getSubmissionData",
      [formInstanceMetadata],
      // Note: the callJSFunction() signature expects the success and error
      // callback functions to have a 'void' return type. However, the callbacks
      // provided here return 'Promise<void>'. This doesn't cause a runtime issue
      // because nothing is awaiting the return from either function.
      // eslint-disable-next-line @typescript-eslint/no-misused-promises
      this.handleFormSaveCommandResponse.bind(this),
      // eslint-disable-next-line @typescript-eslint/no-misused-promises
      this.handleFormSaveCommandError.bind(this)
    )

    // Return the promise object to the caller while waiting for the response
    // message to arrive. The response message handler will resolve the
    // Promise.
    return promise
  }

  /**
   * Success callback function for the "MirataRenderer.getSubmissionData"
   * function call into the webview, which returns the data required to create
   * a form submission. The current form data received is compared to the form
   * data of the most recent submission entity record. If differences are
   * detected, a new form submission entity record is created. The associated
   * pending "deferred" promise is then fulfilled. If an error is incurred when
   * creating the new form submission entity record, the pending "deferred"
   * promise is rejected.
   * @param {FormSubmissionData} formSubmissionData the data required to create
   *    a form submission
   * @returns {Promise<void>}
   */
  private async handleFormSaveCommandResponse(formSubmissionData: FormSubmissionData): Promise<void> {
    try {
      let savePerformed = false
      // Note that if a previous submission does not exist, undefined is returned
      const previousFormSubmission = await new FormSubmission(
        this.context,
        this._inputParameters.formService,
        this._inputParameters.formSubmissionQueryOptions
      ).getFormDataFromPreviousSubmission(FormDataFormat.string)

      if (previousFormSubmission !== JSON.stringify(formSubmissionData.formData)) {
        // Make all the data required to create a form submission record available
        // to the associated metadata rule via the "global" Client Data object.
        this._mirataFormsClientData.FormSubmissionData = formSubmissionData
        this._mirataFormsClientData.SubmissionQueryOptions = this._inputParameters.formSubmissionQueryOptions
        this._mirataFormsClientData.Definition = this._currentFormDefinition
        this._mirataFormsClientData.FormUser = this._formUser
        // Execute the rule that will create the form submission entity record
        await this.executeActionOrRule(this._inputParameters.formSave)
        savePerformed = true
      }
      // Resolve the pending promise previously returned to the caller
      this._saveFormDeferredPromise.resolve({ result: ExternalCommandResult.success, data: { savePerformed } })
    } catch (error) {
      // Log the error, but do not notify the user here. Return the error when
      // the promise if rejected and let the calling logic decide how the
      // how the user gets notified.
      const component = "MDK Extension Control command execution"
      await this.errorHandler(
        error,
        ErrorClass.logOnly,
        this.getErrorData(undefined, {
          component,
          definitionId: this._currentFormDefinition.id,
          definitionVersion: this._currentFormDefinition.version,
          mdkInfo: { errorData: { externalCommand: ExternalCommand.saveForm } }
        })
      )
      this._saveFormDeferredPromise.reject({ result: ExternalCommandResult.error, error })
    } finally {
      // Clean up
      this._saveFormDeferredPromise = undefined
    }
  }

  /**
   * Error callback function for the "MirataRenderer.getSubmissionData"
   * function call into the webview
   * @param {unknown} err the error information
   * @returns {Promise<void>}
   */
  private async handleFormSaveCommandError(err: unknown): Promise<void> {
    const error = err instanceof Error ? err : typeof err === "string" ? new Error(err) : new Error(`Caught a non-error: ${JSON.stringify(err)}`)
    // Log the error, but do not notify the user here. Return the error when
    // the promise if rejected and let the calling logic decide how the
    // how the user gets notified.
    const component = "MDK Extension Control command execution"
    await this.errorHandler(
      error,
      ErrorClass.logOnly,
      this.getErrorData(undefined, {
        component,
        definitionId: this._currentFormDefinition.id,
        definitionVersion: this._currentFormDefinition.version,
        mdkInfo: { errorData: { externalCommand: ExternalCommand.saveForm } }
      })
    )
    this._saveFormDeferredPromise.reject({ result: ExternalCommandResult.error, error })
    // Clean up
    this._saveFormDeferredPromise = undefined
  }

  /**
   * Returns the Nativescipt `view` of this extension to be displayed.
   */
  public view() {
    return this._webView
  }

  /**
   * Called by the MDK architecture to determine if this extension's view is
   * implemented as a native or NativeScript plugin.  In the case of the
   * Mirata Form MDK extension, the view is implemented by a NativeScript
   * control.
   */
  public viewIsNative() {
    return false
  }

  /**
   * Called by the MDK control factory to retrieve the NativeScript `Observable`
   * object implemented by this control.
   */
  public observable() {
    if (!this._observable) {
      this._observable = new BaseObservable(this, this.definition(), this.page())
    }
    return this._observable
  }

  /**
   * Called by the MDK architecture to set the value of this control.  This is
   * an abstract method of the MDK IControl class (which this extension extends)
   * that must be implemented.  However, any calls made to this method by the
   * MDK architecture are effectively ignored.
   *
   * Note: the promise returned by this function is effectively ignored
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public setValue(value: any, notify: boolean, isTextValue?: boolean): Promise<any> {
    // return undefined
    return Promise.resolve()
  }

  /**
   * Called by the MDK architecture to set the container for this control.  This is
   * an abstract method of the MDK IControl class (which this extension extends)
   * that must be implemented.  However, any calls made to this method by the
   * MDK architecture are effectively ignored.
   */
  public setContainer(container: IControl) {
    // do nothing
  }

  /**
   * Called by the MDK architecture when the MDK page that displays
   * this control is being dismissed and the control is being destroyed.
   */
  public destory(): void {
    // Destroy the WebViewInterface instantiation
    this._webViewInterface.destroy()
    // Destory the {N} WebView instantiation
    this._webView.destroyNode(true)
  }
}
