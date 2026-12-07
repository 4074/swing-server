/* eslint-disable @typescript-eslint/no-explicit-any */
// Placeholder - replaced by the domain migration task.

function notImplemented(fn: string): never {
  throw new Error(`[services/poetry-action] ${fn} is not implemented yet`)
}

export async function findOne(...args: any[]): Promise<any> {
  notImplemented('findOne')
}

export async function like(...args: any[]): Promise<any> {
  notImplemented('like')
}

export async function countLike(...args: any[]): Promise<any> {
  notImplemented('countLike')
}
