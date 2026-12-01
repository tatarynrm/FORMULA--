import { ApiProperty } from '@nestjs/swagger';
import { IsObject } from 'class-validator';

export class SaveSiteSectionDto {
  // The shape depends on the section, so the service checks it against SITE_SECTIONS.
  @ApiProperty({ type: Object })
  @IsObject()
  data!: Record<string, unknown>;
}
