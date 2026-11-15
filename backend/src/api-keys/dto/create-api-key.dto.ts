import {
  ArrayNotEmpty,
  IsArray,
  IsISO8601,
  IsIn,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';
import { API_KEY_SCOPES, type ApiKeyScope } from '../api-key-scopes.js';

export class CreateApiKeyDto {
  @IsString()
  @Length(1, 100)
  name!: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsIn(API_KEY_SCOPES, { each: true })
  scopes!: ApiKeyScope[];

  @IsOptional()
  @IsISO8601()
  expiresAt?: string;
}
