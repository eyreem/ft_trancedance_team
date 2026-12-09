import { Transform } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsDefined,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from "class-validator";
import {
  ApiProperty,
  ApiPropertyOptional,
  PartialType,
  PickType,
} from "@nestjs/swagger";

const trim = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;

export class CreateRoomDto {
  @ApiProperty({ example: "Study Room A" })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ enum: ["study", "meeting"] })
  @IsIn(["study", "meeting"])
  type!: "study" | "meeting";

  @ApiProperty({ minimum: 1, maximum: 1000 })
  @IsInt()
  @Min(1)
  @Max(1000)
  capacity!: number;

  @ApiProperty({ example: "First floor" })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  location!: string;

  @ApiPropertyOptional({ default: true })
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional({ type: [Number], example: [8, 9, 10, 14, 15], description: "Available daily hours (0–23). An empty list closes every slot." })
  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(24)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(23, { each: true })
  availableHours?: number[];

  @ApiPropertyOptional({ type: [String], example: ["wifi", "whiteboard"] })
  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(50, { each: true })
  equipment?: string[];
}

export class UpdateRoomDto extends PartialType(CreateRoomDto, {
  skipNullProperties: false,
}) {}

export class ImportRoomDto extends CreateRoomDto {
  @ApiPropertyOptional({ format: "uuid" })
  @ValidateIf((_, value) => value !== undefined)
  @IsUUID()
  id?: string;
}

export class ReplaceRoomDto extends PickType(CreateRoomDto, [
  "name",
  "type",
  "capacity",
  "location",
] as const) {
  @ApiProperty({
    type: [Number],
    example: [8, 9, 10, 14, 15],
    description: "Required; provide the complete list of available daily hours (0–23).",
  })
  @IsDefined()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(24)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(23, { each: true })
  availableHours!: number[];

  @ApiProperty({ description: "Required when replacing a room." })
  @IsDefined()
  @IsBoolean()
  active!: boolean;

  @ApiProperty({
    type: [String],
    description: "Required; provide the complete equipment list.",
  })
  @IsDefined()
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(50, { each: true })
  equipment!: string[];
}
