import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  Matches,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const emptyToNull = ({ value }: { value: unknown }) => {
  const result = trim({ value });
  return result === '' ? null : result;
};

export class SaveTelegramCourseDto {
  @ApiProperty({ maxLength: 120 })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  title!: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  summary = '';

  @ApiPropertyOptional({ maxLength: 300 })
  @Transform(trim)
  @IsString()
  @MaxLength(300)
  audience = '';

  @ApiPropertyOptional({ maxLength: 4000 })
  @Transform(trim)
  @IsString()
  @MaxLength(4000)
  program = '';

  @ApiPropertyOptional({ maxLength: 120 })
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  format = '';

  @ApiPropertyOptional({ maxLength: 120 })
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  teacher = '';

  @ApiPropertyOptional({ maxLength: 180 })
  @Transform(trim)
  @IsString()
  @MaxLength(180)
  startInfo = '';

  @ApiPropertyOptional({ maxLength: 100 })
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  duration = '';

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @MaxLength(500)
  @Matches(/^https:\/\//, { message: 'platformUrl must use https' })
  platformUrl: string | null = null;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @MaxLength(500)
  @Matches(/^https:\/\//, { message: 'chatUrl must use https' })
  chatUrl: string | null = null;

  @ApiProperty()
  @IsBoolean()
  isPublished = false;

  @ApiPropertyOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  sortOrder = 0;
}

export class UpdateTelegramLeadDto {
  @ApiProperty({ enum: ['new', 'in_progress', 'answered', 'closed'] })
  @IsIn(['new', 'in_progress', 'answered', 'closed'])
  status!: 'new' | 'in_progress' | 'answered' | 'closed';

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  internalNote = '';

  @ApiPropertyOptional({
    maxLength: 3000,
    description: 'Plain-text reply sent to the Telegram user',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(3000)
  reply?: string;
}
