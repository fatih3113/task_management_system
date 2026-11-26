import {
  Equals,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export const TASK_STATUSES = [
  'todo',
  'in_progress',
  'done',
  'cancelled',
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['low', 'medium', 'high'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export class CreateTaskDto {
  @Type(() => Number)
  @IsInt({ message: 'projectId harus berupa angka' })
  @IsPositive({ message: 'projectId harus berupa angka positif' })
  projectId: number;

  @IsString()
  @IsNotEmpty({ message: 'Judul tugas tidak boleh kosong' })
  @MaxLength(200, { message: 'Judul tugas maksimal 200 karakter' })
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @Equals(undefined, {
    message:
      'Status tidak boleh diisi saat membuat tugas. Status otomatis "todo"',
  })
  status?: string;

  @IsOptional()
  @IsIn(TASK_PRIORITIES, {
    message: `priority harus salah satu dari: ${TASK_PRIORITIES.join(', ')}`,
  })
  priority?: string;

  @IsOptional()
  @IsDateString({}, { message: 'dueDate harus berformat YYYY-MM-DD' })
  dueDate?: string;

  /** Maks anggota yang boleh di-assign ke task ini. Default 5, min 1, maks 20. */
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'maxAssignees harus berupa angka bulat' })
  @Min(1, { message: 'maxAssignees minimal 1' })
  @Max(20, { message: 'maxAssignees maksimal 20' })
  maxAssignees?: number;
}

export class FindTasksQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  projectId?: number;

  @IsOptional()
  @IsIn(TASK_STATUSES, {
    message: `status harus salah satu dari: ${TASK_STATUSES.join(', ')}`,
  })
  status?: string;

  @IsOptional()
  @IsIn(TASK_PRIORITIES, {
    message: `priority harus salah satu dari: ${TASK_PRIORITIES.join(', ')}`,
  })
  priority?: string;
}