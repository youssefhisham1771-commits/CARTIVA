import { Transform } from 'class-transformer';
import { IsArray, IsEmail, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateInvitationDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @IsIn(['ADMIN', 'MANAGER', 'STAFF'])
  role!: 'ADMIN' | 'MANAGER' | 'STAFF';

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  permissions?: string[];
}
