import { Controller, Post, Query } from '@nestjs/common';
import { MacroSyncService } from './macro-sync.service.js';

@Controller('debug/macro-sync')
export class MacroSyncController {
  constructor(private readonly macroSyncService: MacroSyncService) {}

  @Post('currencies')
  async syncCurrencies(@Query('days') days?: string) {
    const { fromDate, toDate } = this.resolveDateRange(days);
    await this.macroSyncService.syncCurrenciesRange(fromDate, toDate);
    return { ok: true, table: 'asset_quotes (currencies)' };
  }

  @Post('metals')
  async syncMetals(@Query('days') days?: string) {
    const { fromDate, toDate } = this.resolveDateRange(days);
    await this.macroSyncService.syncMetalsRange(fromDate, toDate);
    return { ok: true, table: 'asset_quotes (metals)' };
  }

  @Post('key-rate')
  async syncKeyRate(@Query('days') days?: string) {
    const { fromDate, toDate } = this.resolveDateRange(days);
    await this.macroSyncService.syncKeyRateRange(fromDate, toDate);
    return { ok: true, table: 'macro_indicators' };
  }

  @Post('inflation')
  async syncInflation(@Query('days') days?: string) {
    const effectiveDays = days ?? '60';
    const { fromDate, toDate } = this.resolveDateRange(effectiveDays);

    await this.macroSyncService.syncInflationRange(fromDate, toDate);
    return { ok: true, table: 'macro_indicators (inflation)' };
  }

  @Post('zcyc')
  async syncZcyc(@Query('days') days?: string) {
    const { fromDate, toDate } = this.resolveDateRange(days);
    await this.macroSyncService.syncZcycRange(fromDate, toDate);
    return { ok: true, table: 'zcyc_curves' };
  }

  @Post('market-rates')
  async syncMarketRates(@Query('days') days?: string) {
    const { fromDate, toDate } = this.resolveDateRange(days);
    await this.macroSyncService.syncMarketRatesRange(fromDate, toDate);
    return { ok: true, table: 'market_rates' };
  }

  @Post('history-10y')
  async syncHistory10Years() {
    void this.macroSyncService.syncHistory10Years();
    return { ok: true, message: 'Загрузка истории за 10 лет запущена в фоне' };
  }
  private resolveDateRange(daysParam?: string): {
    fromDate: Date;
    toDate: Date;
  } {
    const days = Number(daysParam) > 0 ? Number(daysParam) : 14;
    const toDate = new Date();
    const fromDate = new Date(toDate);
    fromDate.setUTCDate(fromDate.getUTCDate() - days);

    return { fromDate, toDate };
  }
}
