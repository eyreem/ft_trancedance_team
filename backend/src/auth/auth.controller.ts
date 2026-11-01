import {
  Body,
  Controller,
  HttpCode,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ApiErrorDto } from '../common/errors/api-error.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  @Post('register')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Validate registration data',
    description:
      'Validates and normalizes registration data. Account persistence is handled by a later auth service.',
  })
  @ApiOkResponse({ type: RegisterDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  register(@Body() dto: RegisterDto): RegisterDto {
    return dto;
  }

  @Post('login')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Validate login data',
    description:
      'Validates and normalizes login data. Authentication is handled by a later auth service.',
  })
  @ApiOkResponse({ type: LoginDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  login(@Body() dto: LoginDto): LoginDto {
    return dto;
  }
}
