import { TESTS, VIDEO_UPLOAD } from '@formula/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class StartVideoUploadDto {
  @ApiProperty({ maxLength: TESTS.TITLE_MAX_LENGTH, example: 'Лекція 1. Амінокислоти' })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(TESTS.TITLE_MAX_LENGTH)
  title!: string;

  @ApiProperty({ description: 'Size of the file in bytes', maximum: VIDEO_UPLOAD.maxBytes })
  @IsInt()
  @Min(1)
  @Max(VIDEO_UPLOAD.maxBytes)
  sizeBytes!: number;

  @ApiProperty({ enum: VIDEO_UPLOAD.mimeTypes })
  @IsIn(VIDEO_UPLOAD.mimeTypes)
  mimeType!: string;
}
