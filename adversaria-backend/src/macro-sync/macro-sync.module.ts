// src/macro-sync/macro-sync.module.ts
import { Module } from '@nestjs/common';
import { CbrClientService } from './cbr-client.service.js';
import { CbrParserService } from './cbr-parser.service.js';
import { MacroSyncService } from './macro-sync.service.js';
import { DrizzleModule } from '../database/drizzle.module.js';
import { MacroSyncController } from './macro-sync.controller.js';

@Module({
  imports: [DrizzleModule],
  controllers: [MacroSyncController],
  providers: [CbrClientService, CbrParserService, MacroSyncService],
  exports: [MacroSyncService],
})
export class MacroSyncModule {}
