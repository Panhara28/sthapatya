import { IsBoolean, IsInt, Max, Min } from "class-validator";

export class SaveProgressDto {
  @IsInt() @Min(0) @Max(100)
  lastStep: number;

  @IsInt() @Min(0) @Max(100)
  maxStep: number;

  @IsBoolean()
  completed: boolean;
}
