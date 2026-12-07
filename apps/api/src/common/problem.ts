import { HttpException, HttpStatus } from '@nestjs/common';

/** Throw to return an RFC 9457 problem with a stable machine-readable code. */
export class ProblemException extends HttpException {
  constructor(
    status: HttpStatus,
    public readonly code: string,
    title: string,
    public readonly detail?: string,
  ) {
    super({ title, code, detail }, status);
  }
}
