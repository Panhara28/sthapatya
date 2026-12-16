import { Controller, Get, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { PrismaModule } from "./prisma/prisma.module";
import { LessonsModule } from "./lessons/lessons.module";
import { ProgressModule } from "./progress/progress.module";

@Controller()
class HealthController {
  @Get("health")
  health() {
    return { ok: true };
  }
}

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule, LessonsModule, ProgressModule],
  controllers: [HealthController],
})
export class AppModule {}
