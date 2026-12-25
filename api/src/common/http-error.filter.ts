import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      response.status(statusCode).json({ statusCode, message: exception.message });
      return;
    }
    this.logger.error(exception);
    response
      .status(500)
      .json({ statusCode: 500, message: 'Algo falhou do nosso lado. Tente de novo em instantes.' });
  }
}
