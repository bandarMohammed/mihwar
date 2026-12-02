import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  /** Health check used to confirm the API is running (T-080). */
  @Get('health')
  health(): { status: string; service: string } {
    return this.appService.health();
  }
}
