/* eslint-disable @typescript-eslint/no-explicit-any */
// Placeholder - replaced by the domain migration task.

function notImplemented(fn: string): never {
  throw new Error(`[services/fake] ${fn} is not implemented yet`)
}

export async function insertUser(...args: any[]): Promise<any> {
  notImplemented('insertUser')
}

export async function clearLikeAndComment(...args: any[]): Promise<any> {
  notImplemented('clearLikeAndComment')
}

export async function addLikeAndComment(...args: any[]): Promise<any> {
  notImplemented('addLikeAndComment')
}
