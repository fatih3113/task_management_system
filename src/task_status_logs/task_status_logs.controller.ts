import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { TaskStatusLogsService } from './task_status_logs.service.js';
import { TaskStatusLog } from './entities/task_status_log.entity.js';
import { FindTaskStatusLogsQueryDto } from './dto/create-task_status_log.dto.js';

@Controller('task-status-logs')
export class TaskStatusLogsController {
  constructor(private readonly taskStatusLogsService: TaskStatusLogsService) {}

  @Get()
  findAll(@Query() query: FindTaskStatusLogsQueryDto): Promise<TaskStatusLog[]> {
    return this.taskStatusLogsService.findAll(query);
  }

  @Get('task/:taskId')
  findByTask(
    @Param('taskId', ParseUUIDPipe) taskId: string,
  ): Promise<TaskStatusLog[]> {
    return this.taskStatusLogsService.findByTask(taskId);
  }
}
