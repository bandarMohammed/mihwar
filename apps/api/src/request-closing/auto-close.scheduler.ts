import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { AutoCloseService } from './auto-close.service';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Runs the automatic close once a day while the server is up.
 * TODO: replace with a real scheduler (cron / queue) when the team picks one — no task
 * owns background jobs yet (docs/architecture.md §8.3 covers analysis jobs only).
 * ⚠️ OPEN QUESTION: with this timer a restart resets the 24-hour wait; it is enough
 * for the MVP because every run closes everything that is already overdue.
 */
@Injectable()
export class AutoCloseScheduler
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(AutoCloseScheduler.name);
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly autoClose: AutoCloseService) {}

  onApplicationBootstrap(): void {
    if (process.env.NODE_ENV === 'test') return; // tests call the service directly
    this.timer = setInterval(() => void this.run(), DAY_MS);
    this.timer.unref(); // never keeps the process alive
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async run(): Promise<void> {
    try {
      const { closed, failed } =
        await this.autoClose.closeStaleResolvedRequests();
      this.logger.log(
        `auto close: ${closed.length} closed, ${failed.length} failed`,
      );
    } catch (error) {
      this.logger.error(
        'auto close run failed',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}
