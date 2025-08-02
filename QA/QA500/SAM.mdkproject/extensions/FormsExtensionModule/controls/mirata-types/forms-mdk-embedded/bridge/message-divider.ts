/*!
 * Copyright 2024 Mirata Software LLC
 */

import { BridgeMessage } from "./bridge-message"
import { MirataMessage } from "./mirata-message"

/**
 * Take any MirataMessage and turn it into one or more BridgeMessages that can travel through the
 * bridge between the WebView and the Mirata MDK Extension Control
 */
export class MessageDivider {
  static MAX_SIZE = 1 * 1024 * 1024

  private bridgeMessages: Array<BridgeMessage>

  constructor(message: MirataMessage<unknown>) {
    const serializedMessage = JSON.stringify(message)
    this.bridgeMessages = this.chunkSubstr(serializedMessage, MessageDivider.MAX_SIZE).map(
      (chunk: string, index: number, chunks: Array<string>) => new BridgeMessage(message.id, index, chunks.length, chunk)
    )
  }

  get messages(): Array<BridgeMessage> {
    return this.bridgeMessages
  }

  private chunkSubstr(str: string, size: number): Array<string> {
    const numChunks = Math.ceil(str.length / size)
    const chunks = new Array(numChunks)
    for (let i = 0, o = 0; i < numChunks; ++i, o += size) {
      chunks[i] = str.substr(o, size)
    }
    return chunks
  }
}
