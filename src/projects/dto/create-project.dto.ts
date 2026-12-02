import {
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export const PROJECT_STATUSES = ['active', 'on_hold', 'completed'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export class CreateProjectDto {
  @IsUUID(undefined, { message: 'teamId harus berupa UUID yang valid' })
  teamId: string;

  @IsString()
  @IsNotEmpty({ message: 'Nama proyek tidak boleh kosong' })
  @MaxLength(100, { message: 'Nama proyek maksimal 100 karakter' })
  nama: string;

  @IsString()
  @IsNotEmpty({ message: 'Status proyek tidak boleh kosong' })
  @MaxLength(20, { message: 'Status proyek maksimal 20 karakter' })
  @IsIn(PROJECT_STATUSES, {
    message: `status harus salah satu dari: ${PROJECT_STATUSES.join(', ')}`,
  })
  status: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsDateString({}, { message: 'startDate harus berformat YYYY-MM-DD' })
  startDate?: string;

  @IsOptional()
  @IsDateString({}, { message: 'endDate harus berformat YYYY-MM-DD' })
  endDate?: string;
}

export class FindProjectsQueryDto {
  @IsOptional()
  @IsUUID(undefined, { message: 'teamId harus berupa UUID yang valid' })
  teamId?: string;

  @IsOptional()
  @IsString()
  @IsIn(PROJECT_STATUSES, {
    message: `status harus salah satu dari: ${PROJECT_STATUSES.join(', ')}`,
  })
  status?: string;
}
