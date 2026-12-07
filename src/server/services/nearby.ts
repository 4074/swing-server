/* eslint-disable @typescript-eslint/no-explicit-any */
// Placeholder - replaced by the domain migration task.

function notImplemented(fn: string): never {
  throw new Error(`[services/nearby] ${fn} is not implemented yet`)
}

export async function get(...args: any[]): Promise<any> {
  notImplemented('get')
}

export async function getToken(...args: any[]): Promise<any> {
  notImplemented('getToken')
}
