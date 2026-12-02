import { IsOptional, IsUUID } from 'class-validator';

export class FindTaskStatusLogsQueryDto {
  @IsOptional()
  @IsUUID(undefined, { message: 'taskId harus berupa UUID yang valid' })
  taskId?: string;
}
