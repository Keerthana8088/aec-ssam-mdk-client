/*!
 * Copyright 2022 Mirata Software LLC
 */

import { BridgeMessage } from "./bridge-message"
import { MirataMessage } from "./mirata-message"
// import { MirataMessageFactory } from "./mirata-message-factory"

/**
 * Take a collection of BridgeMessages and reassemble them into a MirataMessage that can be processed
 */
export class MessageAssembler {
  private receivedBridgeMessages = 0
  private bridgeMessages: Array<BridgeMessage>

  constructor(
    readonly id: string,
    readonly total: number
  ) {
    this.bridgeMessages = new Array<BridgeMessage>(total)
  }

  public addMessage(message: BridgeMessage) {
    if (message.id !== this.id) {
      throw new Error("BridgeError: Invalid bridge message sent to assembler")
    }

    if (!!this.bridgeMessages[message.index]) {
      throw new Error("BridgeError: Repeated bridge message sent to assembler")
    }

    if (message.index < 0 || message.index >= this.total) {
      throw new Error("BridgeError: Invalid bridge message index sent to assembler")
    }

    this.bridgeMessages[message.index] = message
    this.receivedBridgeMessages += 1
  }

  public isComplete(): boolean {
    return this.receivedBridgeMessages === this.total
  }

  public assembleMessage(): MirataMessage {
    if (!this.isComplete()) {
      throw new Error("BridgeError: Attempt to assemble an incomplete message")
    }
    const serializedMessageData = this.bridgeMessages.map(bridgeMessage => bridgeMessage.data).join("")
    return JSON.parse(serializedMessageData)
  }
}
