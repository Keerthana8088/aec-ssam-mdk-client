/*!
 * Copyright 2024 Mirata Software LLC
 */

/**
 * A serialized version of this is what actually travels through the bridge in either direction
 */
export class BridgeMessage {
  static OP_CODE = "BRIDGE_MESSAGE"

  constructor(
    readonly id: string,
    readonly index: number,
    readonly total: number,
    readonly data: string
  ) {}

  public serialize(): string {
    // Optimization: For this object, serializing this way is much faster than stringifying/parsing JSON
    return `${this.id}:${this.index}:${this.total}:${this.data}`
  }

  public static deserialize(serializedMessage: string): BridgeMessage {
    // Parse it
    const idEnd = serializedMessage.indexOf(":")
    const id = serializedMessage.substring(0, idEnd)

    const indexEnd = serializedMessage.indexOf(":", idEnd + 1)
    const index = parseInt(serializedMessage.substring(idEnd + 1, indexEnd), 10)

    const totalEnd = serializedMessage.indexOf(":", indexEnd + 1)
    const total = parseInt(serializedMessage.substring(indexEnd + 1, totalEnd), 10)

    const data = serializedMessage.substring(totalEnd + 1)

    return new BridgeMessage(id, index, total, data)
  }
}
