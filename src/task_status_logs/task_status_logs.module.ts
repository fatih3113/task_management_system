import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TaskStatusLog } from './entities/task_status_log.entity.js';
import { TaskStatusLogsService } from './task_status_logs.service.js';
import { TaskStatusLogsController } from './task_status_logs.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([TaskStatusLog])],
  controllers: [TaskStatusLogsController],
  providers: [TaskStatusLogsService],
  exports: [TaskStatusLogsService],
})
export class TaskStatusLogsModule {}
