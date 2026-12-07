import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { ZodValidationException } from 'nestjs-zod';
import type { Request, Response } from 'express';
import type { ProblemDetails } from '@devskill/shared';
import { ProblemException } from './problem.js';
import { ZodError } from 'zod';

const CODES: Record<number, string> = {
  400: 'bad_request',
  401: 'unauthenticated',
  403: 'forbidden',
  404: 'not_found',
  409: 'conflict',
  422: 'validation_failed',
  429: 'rate_limited',
};

@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger('ProblemFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();
    let problem: ProblemDetails;

    if (exception instanceof ZodValidationException) {
      const zodError = exception.getZodError() as ZodError;
      problem = {
        type: 'about:blank',
        title: 'Validation failed',
        status: 422,
        code: 'validation_failed',
        errors: zodError.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      };
    } else if (exception instanceof ProblemException) {
      problem = {
        type: 'about:blank',
        title: (exception.getResponse() as { title: string }).title,
        status: exception.getStatus(),
        code: exception.code,
        detail: exception.detail,
      };
    } else if (exception instanceof ThrottlerException) {
      problem = { type: 'about:blank', title: 'Too many requests', status: 429, code: 'rate_limited' };
    } else if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const message = typeof body === 'string' ? body : (body as { message?: string | string[] }).message;
      problem = {
        type: 'about:blank',
        title: Array.isArray(message) ? message.join('; ') : (message ?? exception.message),
        status,
        code: CODES[status] ?? `http_${status}`,
      };
    } else {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
      problem = {
        type: 'about:blank',
        title: 'Internal server error',
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        code: 'internal_error',
      };
    }
    problem.instance = req.originalUrl;
    res.status(problem.status).type('application/problem+json').json(problem);
  }
}
