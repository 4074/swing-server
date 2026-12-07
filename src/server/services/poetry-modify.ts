/* eslint-disable @typescript-eslint/no-explicit-any */
// Placeholder - replaced by the domain migration task.

function notImplemented(fn: string): never {
  throw new Error(`[services/poetry-modify] ${fn} is not implemented yet`)
}

export async function list(...args: any[]): Promise<any> {
  notImplemented('list')
}

export async function create(...args: any[]): Promise<any> {
  notImplemented('create')
}
