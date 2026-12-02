import { ApiProperty } from '@nestjs/swagger';
import { IsObject } from 'class-validator';

export class SaveSiteSectionDto {
  // Форма залежить від секції, тому сервіс звіряє її з SITE_SECTIONS.
  @ApiProperty({ type: Object })
  @IsObject()
  data!: Record<string, unknown>;
}
