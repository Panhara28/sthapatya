import { Controller, Get, Param, Query } from "@nestjs/common";
import { LessonsService } from "./lessons.service";

@Controller()
export class LessonsController {
  constructor(private readonly lessons: LessonsService) {}

  /** Modules with their lesson summaries (drawer + world map). */
  @Get("modules")
  modules(@Query("lang") lang?: string) {
    return this.lessons.modules(lang);
  }

  @Get("lessons")
  list(@Query("module") module?: string, @Query("difficulty") difficulty?: string, @Query("lang") lang?: string) {
    return this.lessons.list({ module: module || undefined, difficulty: difficulty || undefined }, lang);
  }

  @Get("lessons/:id")
  get(@Param("id") id: string, @Query("lang") lang?: string) {
    return this.lessons.get(id, lang);
  }

  /** Full-text-ish search across titles, concepts and step captions. */
  @Get("search")
  search(@Query("q") q = "", @Query("lang") lang?: string) {
    return this.lessons.search(q.slice(0, 100), lang);
  }
}
