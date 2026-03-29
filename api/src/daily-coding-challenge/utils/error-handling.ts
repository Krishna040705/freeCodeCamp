import type { FastifyBaseLogger, FastifyReply } from 'fastify';

export const internalServerErrorResponse = {
  type: 'error',
  message: 'Internal server error.'
} as const;

type SendInternalServerErrorParams = {
  error: unknown;
  logMessage: string;
  logger: Pick<FastifyBaseLogger, 'error'>;
  reply: FastifyReply;
};

/**
 * Logs a route failure and sends the standard internal server error response.
 */
export function sendInternalServerError({
  error,
  logMessage,
  logger,
  reply
}: SendInternalServerErrorParams) {
  logger.error(error, logMessage);

  return reply.status(500).send(internalServerErrorResponse);
}
