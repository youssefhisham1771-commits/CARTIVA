import { IsArray, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateMembershipDto {
  @IsIn(['ADMIN', 'MANAGER', 'STAFF'])
  role!: 'ADMIN' | 'MANAGER' | 'STAFF';

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  permissions?: string[];
}
