import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const { statusCode, message } = this.describe(exception);
    host.switchToHttp().getResponse<Response>().status(statusCode).json({ statusCode, message });
  }

  private describe(exception: unknown): { statusCode: number; message: string } {
    if (exception instanceof HttpException) {
      return { statusCode: exception.getStatus(), message: exception.message };
    }
    if ((exception as { statusCode?: number } | null)?.statusCode === 413) {
      return { statusCode: 413, message: 'O conteúdo enviado é grande demais.' };
    }
    this.logger.error(exception);
    return { statusCode: 500, message: 'Algo falhou do nosso lado. Tente de novo em instantes.' };
  }
}
