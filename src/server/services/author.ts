/* eslint-disable @typescript-eslint/no-explicit-any */
// Placeholder - replaced by the domain migration task.

function notImplemented(fn: string): never {
  throw new Error(`[services/author] ${fn} is not implemented yet`)
}

export async function list(...args: any[]): Promise<any> {
  notImplemented('list')
}

export async function findByName(...args: any[]): Promise<any> {
  notImplemented('findByName')
}

export async function listGrouped(...args: any[]): Promise<any> {
  notImplemented('listGrouped')
}
