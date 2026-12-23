import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';

interface CustomError extends Error {
  statusCode?: number;
  status?: number;
  type?: string;
  code?: string;
  kind?: string;
}

/**
 * The last stop for any error. Clients get a short, safe message. Internal details (database errors, file paths,
 * parser internals, stack traces) are logged on the server and are only shown to the developer when NODE_ENV is explicitly "development".
 */
const errorHandler = (err: CustomError, req: Request, res: Response, _next: NextFunction): void => {
  let statusCode = err.statusCode || err.status || 500;
  let message = 'Something went wrong. Please try again.';

  if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'That request is too large.';
  } else if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    statusCode = 400;
    message = 'The request body is not valid JSON.';
  } else if (err.name === 'MulterError') {
    statusCode = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'That file is too large (the limit is 1 MB).' : 'The file upload was not accepted.';
  } else if (err.kind === 'ObjectId' || err.name === 'CastError') {
    statusCode = 404;
    message = 'Resource not found';
  } else if (err.message && err.message.includes('duplicate key')) {
    statusCode = 400;
    message = 'That value is already in use.';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Some of the details you entered are not valid.';
  } else if (statusCode < 500 && err.message) {
    message = err.message; // an error we raised on purpose for the client, e.g. "Only PDF files are allowed"
  }

  if (statusCode >= 500) console.error(`Unhandled error on ${req.method} ${req.path}:`, err);

  res.status(statusCode).json({
    success: false,
    message,
    ...(env.DEBUG ? { stack: err.stack } : {}), // never sent in production
  });
};

export default errorHandler;
