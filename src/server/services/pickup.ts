/* eslint-disable @typescript-eslint/no-explicit-any */
// Placeholder - replaced by the domain migration task.

function notImplemented(fn: string): never {
  throw new Error(`[services/pickup] ${fn} is not implemented yet`)
}

export async function list(...args: any[]): Promise<any> {
  notImplemented('list')
}

export async function findOneByIndex(...args: any[]): Promise<any> {
  notImplemented('findOneByIndex')
}

export async function passMatch(...args: any[]): Promise<any> {
  notImplemented('passMatch')
}
