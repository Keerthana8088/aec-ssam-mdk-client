/*!
 * Copyright 2024 Mirata Software
 */
// eslint-disable-next-line import/no-unresolved
import { WebViewInterface } from "nativescript-webview-interface"
import { BridgeMessage } from "./bridge-message"
import { MessageAssembler } from "./message-assembler"
import { MessageDivider } from "./message-divider"
import { DebugMessage, MirataMessageOpcode, MirataRequestMessage, MirataResponseMessage } from "./mirata-message"

interface RequestHandler {
  resolve: (value: unknown) => void
  reject: (reason?: unknown) => void
}

// Package "nativescript-webview-interface" defines *class* "WebViewInterface", which is referenced
// here to define an interface. All the class functions are available to the NativeScript environment,
// but only a subset of functions (emit(), on() and off()) are exposed to the WebView environment.
// The MessageBridge class only utilizes on() to register event callback functions and emit() to send
// send messages/replies across the WebView interface.
interface MessageBridgeInterface extends Omit<WebViewInterface, "off" | "destroy" | "callJSFunction"> {}

export enum Aspect {
  WEBVIEW = "WebView",
  NATIVE = "Native"
}

export class MessageBridge {
  constructor(webViewInterface: MessageBridgeInterface, aspect: Aspect) {
    this.webViewInterface = webViewInterface
    this.aspect = aspect
    if (!webViewInterface.emit || !webViewInterface.on) {
      throw new Error("MessageBridge constructor: WebViewInterface is not present or is not valid")
    }
    webViewInterface.on(BridgeMessage.OP_CODE, this.processBridgeMessage.bind(this))
    if (aspect === Aspect.NATIVE) {
      webViewInterface.on(MirataMessageOpcode.DEBUG, this.handleDebug.bind(this))
    }
  }

  private webViewInterface: MessageBridgeInterface
  private aspect: Aspect

  // This is a map of request message id -to-> request message handler
  // as requests responses are received, they are removed from the map
  private pendingRequests: Map<string, RequestHandler> = new Map()

  // This is a map of message id -to-> message assemblers as multi-part messages
  // come in, an assembler is created to handle them and compose the assembled message
  private messageAssemblers: Map<string, MessageAssembler> = new Map()

  // This is a map of message opcodes -to-> request message callback/handler
  // functions registered using the on() function
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private requestCallbacks: Map<MirataMessageOpcode, (request: MirataRequestMessage<any>) => void> = new Map()

  on<T>(opcode: MirataMessageOpcode, callback: (request: MirataRequestMessage<T>) => void): void {
    this.requestCallbacks.set(opcode, callback)
  }

  processBridgeMessage(serializedBridgeMessage: string): void {
    const bridgeMessage = BridgeMessage.deserialize(serializedBridgeMessage)
    if (bridgeMessage.total === 1) {
      // Optimization: an assembler is not needed for this message because it
      // did not meet the size threshold to have been divided up
      const message = JSON.parse(bridgeMessage.data)
      if (message.request) {
        this.handleRequest(message as MirataRequestMessage)
      } else {
        this.handleResponse(message as MirataResponseMessage)
      }
    } else {
      this.handlePartialBridgeMessage(bridgeMessage)
    }
  }

  /**
   * We have a full response, pass its details to the request's pending promise
   */
  private handleResponse(responseMessage: MirataResponseMessage): void {
    const handler = this.pendingRequests.get(responseMessage.id)
    if (handler) {
      this.pendingRequests.delete(responseMessage.id)
      if (!responseMessage.error) {
        handler.resolve(responseMessage.data)
      } else {
        handler.reject(responseMessage.data)
      }
    } else {
      throw new Error("Bridge Error: Unexpected response!")
    }
  }

  /**
   * We have a full request, process it now
   */
  private handleRequest(requestMessage: MirataRequestMessage): void {
    if (this.requestCallbacks.has(requestMessage.opcode)) {
      this.requestCallbacks.get(requestMessage.opcode)!(requestMessage)
    } else {
      throw new Error(`Bridge Error: no callback handler defined for message opcode ${requestMessage.opcode}`)
    }
  }

  /**
   * We have a partial response message, pass it to the assembler and see if we are done
   */
  private handlePartialBridgeMessage(bridgeMessage: BridgeMessage): void {
    let assembler = this.messageAssemblers.get(bridgeMessage.id)
    if (!assembler) {
      assembler = new MessageAssembler(bridgeMessage.id, bridgeMessage.total)
      this.messageAssemblers.set(assembler.id, assembler)
    }

    assembler.addMessage(bridgeMessage)

    if (assembler.isComplete()) {
      const message = assembler.assembleMessage()
      this.messageAssemblers.delete(assembler.id)
      if (message.request) {
        this.handleRequest(message as MirataRequestMessage)
      } else {
        this.handleResponse(message as MirataResponseMessage)
      }
    }
  }

  /**
   * This is for "requests" that do not require a responses (i.e.- one-way
   * notification messages). Note that a promise is not returned, which makes
   * the API easier to use for requests of this type.
   */
  sendRequest<T>(message: MirataRequestMessage<T>): void {
    const messageDivider = new MessageDivider(message)
    const bridgeMessages = messageDivider.messages
    bridgeMessages.forEach(bridgeMessage => this.webViewInterface.emit(BridgeMessage.OP_CODE, bridgeMessage.serialize()))
  }

  /**
   * This is for requests that require a Promise to be returned. The Promise
   * will be resolved or rejected by this class when the corresponding response
   * message is received.
   */
  sendRequestWithPromise<T, R>(message: MirataRequestMessage<T>): Promise<R> {
    const messagePromise = new Promise<R>((resolve, reject) => {
      this.pendingRequests.set(message.id, {
        // TS wants the explicit upcast
        resolve: resolve as (value: unknown) => void,
        reject
      })
      this.sendRequest(message)
    })
    return messagePromise
  }

  sendResponse<R, T>(message: MirataResponseMessage<R, T>): void {
    const messageDivider = new MessageDivider(message)
    const bridgeMessages = messageDivider.messages
    bridgeMessages.forEach(bridgeMessage => this.webViewInterface.emit(BridgeMessage.OP_CODE, bridgeMessage.serialize()))
  }

  /**
   * Sends debug message text from logic running in the embedded {N} webview to
   * the Mirata {N} extension control. It explicitly utilizes the {N} WebView
   * Interface to transmit the message so that the MessageBridge class functions
   * (as well as the associated message bridge processing classes/functions) can
   * be debugged without causing an "endless loop" of message processing logic
   * invocations.
   *
   * The same MessageBridge class is used on both sides of the {N} WebView
   * Interface. Therefore, if the the debug message text originates from the
   * native side (or "aspect") of the interface, simply call the message handler
   * function directly.
   *
   * Note: this function is not designed for recursive calls. Therefore, this
   * function should not call itself; otherwise, an "endless loop" of function
   * calls will be the result.
   */
  sendDebug(text: string): void {
    const debugText = `>>>DEBUG[${this.aspect}]: ${text}`
    const message = new DebugMessage(debugText)
    if (this.aspect === Aspect.WEBVIEW) {
      this.webViewInterface.emit(MirataMessageOpcode.DEBUG, message)
    } else {
      // The debug message originated from the native MessageBridge instantiation,
      // so no need to send it across the bridge; simply call the handler directly.
      this.handleDebug(message)
    }
  }

  /**
   * A callback function can be registered to handle  debug messages. However,
   * if a call function is not registered, the debug message text will be output
   * to STDERR via console.error().
   *
   * Note: the sendDebug() cannot be called from this function; otherwise, an
   * "endless loop" of function calls will be the result.
   */
  handleDebug(message: DebugMessage): void {
    if (this.requestCallbacks.has(MirataMessageOpcode.DEBUG)) {
      this.requestCallbacks.get(MirataMessageOpcode.DEBUG)!(message)
    } else {
      console.error(message.data)
    }
  }
}
