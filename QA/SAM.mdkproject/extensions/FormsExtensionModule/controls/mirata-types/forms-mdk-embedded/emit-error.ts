/*!
 * Copyright 2024 Mirata Software
 */

/**
 * The standard Node.js Error object contains two "own" (i.e.- not inherited)
 * properties: "message" and "stack". However, the "enumerable" attribute of
 * these properties is set to (boolean) 'false', and this setting prevents
 * these properties from being included in a "serialized" version of a
 * standard Node.js Error object.
 *
 * The "Webview Interface", used to establish the interface between the Mirata
 * MDK Extension Control and the NativeScript WebView control that it
 * instantiates, uses "messages" to communicate information between the two
 * sides of the interface, with most messages being composed of a single
 * JavaScript object. Each message is serialized/deserialzed when sent through
 * the interface. Thus, when an Error object is the sent (or "emitted") as the
 * "message" through the interface, the Error object's "message" and "stack"
 * properties are effectively "lost".
 *
 * An "EmittableError" object is simply one that contains the same "message"
 * and "stack" properties as the standard Error object, but each with the
 * "enumerable" attribute set to (boolean) 'true' (the default value), thus
 * making them "safe" to serialize/deserialize. If the Error object provided
 * to the constructor has additional "own" properties with the "enumerable"
 * property set to 'true', they will be also included in the "emittable"
 * version of the Error.
 *
 * This class provides a means to easily convert between an Error object and
 * an EmittableError object, with either being the "starting point" (i.e.-
 * passed as the constructor parameter). This class also allows a string of
 * "error text" to be passed to the constructor, which will be used to construct
 * a new Error object, and subsequently a new EmittableError object also.
 */
export interface EmittableError {
  message: string
  stack: string
}

export class EmitError {
  private _error: Error
  private _emittableError: EmittableError

  /**
   * Class constructor
   * @param {Error | EmittableError | string} error if an instance of an Error
   *    object, establishes the "Emittable" version of the object; if a string,
   *    creates an Error object, then establishes the "Emittable" version;
   *    otherwise, the parameter is assumed to be object that meets the
   *    EmittableError interface and re-establishes the "Error" version.
   * @throws {Error} if parameter passed in not an instance of an "Error"
   *    object, not a "string" or not an object that meets the "EmittableError"
   *    interface
   */
  constructor(error: Error | EmittableError | string) {
    if (error instanceof Error || typeof error === "string") {
      if (error instanceof Error) {
        this._error = error
      } else {
        this._error = new Error(error)
      }
      // The following will result in *all* "own" properties of the Error object
      // to be included in the "parsedError" object regardless of each property's
      // "enumerable" attribute setting
      const parsedError = JSON.parse(JSON.stringify(this._error, Object.getOwnPropertyNames(this._error)))
      // An Error object originating from the Renderer's transition->error->onError
      // callback was received that did not have "message" as its own property, yet
      // it did have the "message" property in its prototype hierarchy. Check for
      // this special-case scenario and compensate for it.
      if (!("message" in parsedError) && this._error.message) {
        parsedError.message = this._error.message
      }
      // Perform the same check as above, but for the "stack" property
      if (!("stack" in parsedError) && this._error.stack) {
        parsedError.stack = this._error.stack
      }
      // Generate the Emittable version of the Error object
      this._emittableError = {
        message: parsedError.message,
        stack: parsedError.stack,
        ...parsedError
      }
    } else if ("message" in error && "stack" in error) {
      this._emittableError = error
      this._error = new Error(error.message)
      this._error = Object.assign(this._error, error)
    } else {
      throw new Error("Constructor parameter must be Error object, string or object meeting EmittableError interface")
    }
  }

  get error(): Error {
    return this._error
  }

  get emittableError(): EmittableError {
    return this._emittableError
  }
}
