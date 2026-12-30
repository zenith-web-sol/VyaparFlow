import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { corsOptions } from './config/cors.js';
import { env } from './config/env.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { noOperators } from './middleware/noOperators.js';
import { notFound, errorHandler } from './middleware/error.js';
import routes from './routes/index.js';
import { uploadRoot } from './services/storage.service.js';

// The Express app is created here WITHOUT listening on a port.
// server.js starts it; tests import it directly with Supertest.
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', env.TRUST_PROXY_HOPS); // Render (and Vercel, if it forwards /api) sit in front; needed for correct client IPs
app.use(helmet());
app.use(cors(corsOptions));
if (env.NODE_ENV !== 'test') app.use(morgan(env.isProd ? 'combined' : 'dev'));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Locally stored product images (development). In production Cloudinary serves them.
// Helmet's default makes the browser refuse to show these images on another
// origin (the React app), so they are explicitly marked as shareable.
app.use(
  '/uploads',
  express.static(uploadRoot, {
    dotfiles: 'ignore',
    index: false,
    maxAge: '7d', // file names are random and never reused
    setHeaders: (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'),
  })
);

app.use('/api', apiLimiter, noOperators, routes);

app.use(notFound);
app.use(errorHandler);

export default app;
