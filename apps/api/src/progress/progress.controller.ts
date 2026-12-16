import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Put } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { SaveProgressDto } from "./progress.dto";

const CLIENT_ID = /^[a-zA-Z0-9-]{8,64}$/;

/**
 * Anonymous progress sync. The browser keeps progress in localStorage (source of truth
 * for the UI) and mirrors it here under a random client id so it survives cleared storage
 * on the same id and can be inspected server-side.
 */
@Controller("progress")
export class ProgressController {
  constructor(private readonly prisma: PrismaService) {}

  @Get(":clientId")
  async list(@Param("clientId") clientId: string) {
    if (!CLIENT_ID.test(clientId)) throw new BadRequestException("invalid client id");
    const rows = await this.prisma.progress.findMany({ where: { clientId } });
    return Object.fromEntries(rows.map((r) => [r.lessonId, { lastStep: r.lastStep, maxStep: r.maxStep, completed: r.completed }]));
  }

  @Put(":clientId/:lessonId")
  async save(@Param("clientId") clientId: string, @Param("lessonId") lessonId: string, @Body() body: SaveProgressDto) {
    if (!CLIENT_ID.test(clientId)) throw new BadRequestException("invalid client id");
    const lesson = await this.prisma.lesson.findUnique({ where: { id: lessonId }, select: { stepCount: true } });
    if (!lesson) throw new NotFoundException("unknown lesson");
    const clamp = (n: number) => Math.min(n, lesson.stepCount - 1);
    const existing = await this.prisma.progress.findUnique({ where: { clientId_lessonId: { clientId, lessonId } } });
    const data = {
      lastStep: clamp(body.lastStep),
      maxStep: Math.max(clamp(body.maxStep), existing?.maxStep ?? 0),
      completed: body.completed || (existing?.completed ?? false),
    };
    const row = await this.prisma.progress.upsert({
      where: { clientId_lessonId: { clientId, lessonId } },
      create: { clientId, lessonId, ...data },
      update: data,
    });
    return { lastStep: row.lastStep, maxStep: row.maxStep, completed: row.completed };
  }
}
