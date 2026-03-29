import type { FastifyReply } from 'fastify';
import { describe, expect, it, vi } from 'vitest';

import {
  internalServerErrorResponse,
  sendInternalServerError
} from './error-handling.js';

describe('sendInternalServerError', () => {
  it('logs the error and sends the standard 500 response', () => {
    const logger = { error: vi.fn() };
    const reply = {
      status: vi.fn(),
      send: vi.fn()
    };

    reply.status.mockReturnValue(reply);
    reply.send.mockReturnValue(reply);

    const error = new Error('Database error');

    const result = sendInternalServerError({
      error,
      logMessage: 'Failed to get daily coding challenge.',
      logger,
      reply: reply as unknown as FastifyReply
    });

    expect(logger.error).toHaveBeenCalledWith(
      error,
      'Failed to get daily coding challenge.'
    );
    expect(reply.status).toHaveBeenCalledWith(500);
    expect(reply.send).toHaveBeenCalledWith(internalServerErrorResponse);
    expect(result).toBe(reply);
  });
});
