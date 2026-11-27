import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateAdminUserDto } from './update-admin-user.dto.js';

describe('UpdateAdminUserDto', () => {
  it('rejects null email as a validation error instead of treating it as omitted', async () => {
    const dto = plainToInstance(UpdateAdminUserDto, { email: null });
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'email')).toBe(true);
  });
});
