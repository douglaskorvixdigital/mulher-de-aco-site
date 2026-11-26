// An error with an HTTP status, thrown by server code and turned into a JSON response.
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
