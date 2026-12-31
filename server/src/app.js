// Ghép repositories -> services -> routes. Nhận db để test dùng ':memory:'.
import express from 'express';
import { makeUserRepo } from './repositories/userRepo.js';
import { makeSessionRepo } from './repositories/sessionRepo.js';
import { makeRoomRepo } from './repositories/roomRepo.js';
import { makeBookingRepo } from './repositories/bookingRepo.js';
import { makeAuthService } from './services/authService.js';
import { makeRoomService } from './services/roomService.js';
import { makeBookingService } from './services/bookingService.js';
import { makeSuggestService } from './services/suggestService.js';
import { makeNlpService } from './services/nlpService.js';
import { makeStatsService } from './services/statsService.js';
import { makeAuthMiddleware } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { authRoutes } from './routes/auth.js';
import { roomRoutes } from './routes/rooms.js';
import { bookingRoutes } from './routes/bookings.js';
import { suggestionRoutes } from './routes/suggestions.js';
import { nlpRoutes } from './routes/nlp.js';
import { statsRoutes } from './routes/stats.js';

// opts.llmParse (A-28): bộ đọc câu bằng LLM cho FR-07; test không truyền nên luôn dùng regex.
export function makeServices(db, opts = {}) {
  const repos = {
    userRepo: makeUserRepo(db),
    sessionRepo: makeSessionRepo(db),
    roomRepo: makeRoomRepo(db),
    bookingRepo: makeBookingRepo(db),
  };
  const suggestService = makeSuggestService(repos);
  return {
    authService: makeAuthService({ db, ...repos }),
    roomService: makeRoomService(repos),
    bookingService: makeBookingService({ db, ...repos }),
    suggestService,
    nlpService: makeNlpService({ suggestService, llmParse: opts.llmParse, onLlmError: opts.onLlmError }),
    statsService: makeStatsService(repos),
  };
}

export function createApp(db, opts = {}) {
  const services = makeServices(db, opts);
  const mw = makeAuthMiddleware(services.authService);
  const app = express();
  app.use(express.json({ limit: '20kb' }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes(services, mw));
  app.use('/api/rooms', roomRoutes(services, mw));
  app.use('/api/bookings', bookingRoutes(services, mw));
  app.use('/api/suggestions', suggestionRoutes(services, mw));
  app.use('/api/nlp', nlpRoutes(services, mw));
  app.use('/api/stats', statsRoutes(services, mw));

  app.use('/api', notFoundHandler);
  app.use(errorHandler);
  return app;
}
