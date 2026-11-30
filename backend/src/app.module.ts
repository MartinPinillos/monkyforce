import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { databaseOptions } from './database/database.options';
import { TelasModule } from './telas/telas.module';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: databaseOptions }),
    AuthModule,
    TelasModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
