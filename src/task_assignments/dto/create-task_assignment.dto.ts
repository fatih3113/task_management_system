import { IsNotEmpty, IsOptional, IsUUID } from 'class-validator';

export class CreateTaskAssignmentDto {
  @IsNotEmpty({ message: 'taskId tidak boleh kosong' })
  @IsUUID(undefined, { message: 'taskId harus berupa UUID yang valid' })
  taskId: string;

  @IsNotEmpty({ message: 'memberId tidak boleh kosong' })
  @IsUUID(undefined, { message: 'memberId harus berupa UUID yang valid' })
  memberId: string;
}

export class FindTaskAssignmentsQueryDto {
  @IsOptional()
  @IsUUID(undefined, { message: 'taskId harus berupa UUID yang valid' })
  taskId?: string;

  @IsOptional()
  @IsUUID(undefined, { message: 'memberId harus berupa UUID yang valid' })
  memberId?: string;
}
