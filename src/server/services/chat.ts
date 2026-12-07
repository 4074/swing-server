/* eslint-disable @typescript-eslint/no-explicit-any */
// Placeholder - replaced by the domain migration task.

function notImplemented(fn: string): never {
  throw new Error(`[services/chat] ${fn} is not implemented yet`)
}

export async function findChats(...args: any[]): Promise<any> {
  notImplemented('findChats')
}

export async function findChat(...args: any[]): Promise<any> {
  notImplemented('findChat')
}

export async function createMessage(...args: any[]): Promise<any> {
  notImplemented('createMessage')
}

export async function readMessage(...args: any[]): Promise<any> {
  notImplemented('readMessage')
}

export async function getUnreadMessageCount(...args: any[]): Promise<any> {
  notImplemented('getUnreadMessageCount')
}
