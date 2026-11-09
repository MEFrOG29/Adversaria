import { Module } from '@nestjs/common';
import { drizzleProvider } from './drizzle.factory.js';
import { DRIZZLE_PROVIDER } from './database.constants.js';

@Module({
  providers: [drizzleProvider],
  exports: [DRIZZLE_PROVIDER],
})
export class DrizzleModule {}
