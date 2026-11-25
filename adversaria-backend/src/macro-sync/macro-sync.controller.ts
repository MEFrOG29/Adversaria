import { Controller, Post, Query } from '@nestjs/common';
import { MacroSyncService } from './macro-sync.service.js';

@Controller('debug/macro-sync')
export class MacroSyncController {
  constructor(private readonly macroSyncService: MacroSyncService) {}

  @Post('smoke')
  async runSmokeTest(@Query('days') daysParam?: string) {
    const days = Number(daysParam) > 0 ? Number(daysParam) : 14;
    const toDate = new Date();
    const fromDate = new Date(toDate);
    fromDate.setUTCDate(fromDate.getUTCDate() - days);

    await this.macroSyncService.syncRange(fromDate, toDate);
    return {
      ok: true,
      from: fromDate.toISOString().slice(0, 10),
      to: toDate.toISOString().slice(0, 10),
    };
  }
}
