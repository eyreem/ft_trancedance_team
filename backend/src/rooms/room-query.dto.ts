import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";

export class PageQueryDto {
  @ApiPropertyOptional({ type: Number, default: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page: number = 1;

  @ApiPropertyOptional({
    type: Number,
    default: 20,
    minimum: 1,
    maximum: 100,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = 20;
}

export class RoomQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ type: String, maxLength: 100, example: "conference" })
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(120)
  q?: string;

  @ApiPropertyOptional({ enum: ["study", "meeting"] })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(["study", "meeting"])
  type?: "study" | "meeting";

  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  minCapacity?: number;

  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @MaxLength(200)
  location?: string;

  @ApiPropertyOptional({
    description: "Comma-separated equipment names; all must match",
  })
  @ValidateIf((_, v) => v !== undefined)
  @Transform(({ value }) =>
    typeof value === "string" ? value.split(",").map((s) => s.trim()) : value,
  )
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  equipment?: string[];

  @ApiPropertyOptional({ description: "Admin-only filter" })
  @ValidateIf((_, v) => v !== undefined)
  @Transform(({ value }) =>
    value === "true" ? true : value === "false" ? false : value,
  )
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional({
    enum: ["name", "capacity", "location"],
    default: "name",
  })
  @IsIn(["name", "capacity", "location"])
  sort: "name" | "capacity" | "location" = "name";

  @ApiPropertyOptional({ enum: ["asc", "desc"], default: "asc" })
  @IsIn(["asc", "desc"])
  order: "asc" | "desc" = "asc";
}

export class ExportRoomsDto {
  @ApiPropertyOptional({ enum: ["json", "csv"], default: "json" })
  @IsIn(["json", "csv"])
  format: "json" | "csv" = "json";
}
