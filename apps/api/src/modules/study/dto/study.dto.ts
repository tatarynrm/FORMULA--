import {
  DICTIONARY_KINDS,
  DICTIONARY_VALUE_MAX_LENGTH,
  type DictionaryKind,
  FOLDER_GROUPS,
  FOLDER_NAME_MAX_LENGTH,
  type FolderChoice,
  type FolderGroup,
  TOPIC_MAX_LENGTH,
} from '@formula/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Either `id` (an own folder) or `group` + `name`. */
export class FolderDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiPropertyOptional({ enum: FOLDER_GROUPS })
  @ValidateIf((dto: FolderDto) => dto.id === undefined)
  @IsIn(FOLDER_GROUPS)
  group?: FolderGroup;

  @ApiPropertyOptional()
  @ValidateIf((dto: FolderDto) => dto.id === undefined)
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(FOLDER_NAME_MAX_LENGTH)
  name?: string;
}

export class SaveItemDto {
  @ApiPropertyOptional({ type: FolderDto, nullable: true, description: 'Empty: no folder' })
  @IsOptional()
  @ValidateNested()
  @Type(() => FolderDto)
  folder?: FolderDto | null;
}

export function toFolderChoice(dto: FolderDto | null | undefined): FolderChoice {
  if (!dto) return null;
  if (dto.id !== undefined) return { id: dto.id };
  return { group: dto.group as FolderGroup, name: dto.name as string };
}

export class SaveTopicDto extends SaveItemDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(DICTIONARY_VALUE_MAX_LENGTH)
  subject!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(TOPIC_MAX_LENGTH)
  topic!: string;
}

export class RenameFolderDto {
  @ApiProperty()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(FOLDER_NAME_MAX_LENGTH)
  name!: string;
}

export class CreatePresetDto extends RenameFolderDto {
  @ApiProperty({ enum: FOLDER_GROUPS })
  @IsIn(FOLDER_GROUPS)
  group!: FolderGroup;
}

export class CreateDictionaryEntryDto {
  @ApiProperty({ enum: DICTIONARY_KINDS })
  @IsIn(DICTIONARY_KINDS)
  kind!: DictionaryKind;

  @ApiProperty()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(DICTIONARY_VALUE_MAX_LENGTH)
  value!: string;
}
