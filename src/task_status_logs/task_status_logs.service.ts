import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { TaskStatusLog } from './entities/task_status_log.entity.js';
import { FindTaskStatusLogsQueryDto } from './dto/create-task_status_log.dto.js';

@Injectable()
export class TaskStatusLogsService {
  constructor(
    @InjectRepository(TaskStatusLog)
    private readonly logRepository: Repository<TaskStatusLog>,
  ) {}

  async findAll(query: FindTaskStatusLogsQueryDto): Promise<TaskStatusLog[]> {
    const where: FindOptionsWhere<TaskStatusLog> = {};
    if (query.taskId) where.taskId = query.taskId;

    return this.logRepository.find({
      where,
      order: { changedAt: 'DESC' },
    });
  }

  async findByTask(taskId: number): Promise<TaskStatusLog[]> {
    return this.logRepository.find({
      where: { taskId },
      order: { changedAt: 'ASC' },
    });
  }

  async createLog(
    taskId: number,
    oldStatus: string,
    newStatus: string,
    note?: string,
  ): Promise<TaskStatusLog> {
    const log = this.logRepository.create({
      taskId,
      oldStatus,
      newStatus,
      note: note ?? null,
    });
    return this.logRepository.save(log);
  }
}
