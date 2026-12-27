export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`API error: ${status}`)
    this.name = 'ApiError'
  }
}
