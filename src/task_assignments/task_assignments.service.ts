import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere, Repository } from 'typeorm';
import { TaskAssignment } from './entities/task_assignment.entity.js';
import {
  CreateTaskAssignmentDto,
  FindTaskAssignmentsQueryDto,
} from './dto/create-task_assignment.dto.js';
import { Task } from '../tasks/entities/task.entity.js';
import { Member } from '../members/entities/member.entity.js';
import { Project } from '../projects/entities/project.entity.js';
import { TaskStatusLog } from '../task_status_logs/entities/task_status_log.entity.js';

@Injectable()
export class TaskAssignmentsService {
  constructor(
    @InjectRepository(TaskAssignment)
    private readonly taskAssignmentRepository: Repository<TaskAssignment>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(query: FindTaskAssignmentsQueryDto): Promise<TaskAssignment[]> {
    const where: FindOptionsWhere<TaskAssignment> = {};
    if (query.taskId) where.taskId = query.taskId;
    if (query.memberId) where.memberId = query.memberId;

    return this.taskAssignmentRepository.find({
      where,
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<TaskAssignment> {
    const assignment = await this.taskAssignmentRepository.findOne({
      where: { id },
    });

    if (!assignment) {
      throw new NotFoundException(
        `Penugasan dengan id ${id} tidak ditemukan`,
      );
    }

    return assignment;
  }

  async create(assignmentData: CreateTaskAssignmentDto): Promise<TaskAssignment> {
    return this.dataSource.transaction(async (manager) => {
      // 1. member mengambil tugas (cek keberadaan task, member, tim, & kuota)
      const task = await manager.findOne(Task, {
        where: { id: assignmentData.taskId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!task) {
        throw new NotFoundException(
          `Task dengan id ${assignmentData.taskId} tidak ditemukan`,
        );
      }

      if (['done', 'cancelled'].includes(task.status)) {
        throw new BadRequestException(
          `Tugas yang berstatus "${task.status}" tidak dapat ditugaskan ke anggota lagi`,
        );
      }

      const member = await manager.findOne(Member, {
        where: { id: assignmentData.memberId },
      });
      if (!member) {
        throw new NotFoundException(
          `Member dengan id ${assignmentData.memberId} tidak ditemukan`,
        );
      }

      const project = await manager.findOne(Project, {
        where: { id: task.projectId },
      });
      if (project && member.teamId !== project.teamId) {
        throw new BadRequestException(
          'Anggota hanya boleh ditugaskan pada tugas dari tim yang sama',
        );
      }

      const existing = await manager.findOne(TaskAssignment, {
        where: {
          taskId: assignmentData.taskId,
          memberId: assignmentData.memberId,
        },
      });
      if (existing) {
        throw new ConflictException(
          'Anggota ini sudah ditugaskan pada tugas tersebut',
        );
      }

      if (task.maxAssignees <= 0) {
        throw new BadRequestException(
          `Kuota penugasan untuk tugas "${task.title}" sudah habis`,
        );
      }

      // 2. data penugasan (assignment) dibuat & disimpan
      const assignment = manager.create(TaskAssignment, {
        taskId: assignmentData.taskId,
        memberId: assignmentData.memberId,
      });
      const saveAssignment = await manager.save(assignment);

      // 3. data detail / log penugasan dibuat & disimpan
      const statusLog = manager.create(TaskStatusLog, {
        taskId: task.id,
        oldStatus: task.status,
        newStatus: task.status,
        note: `Member "${member.nama}" ditugaskan ke tugas "${task.title}"`,
      });
      await manager.save(statusLog);

      // 4. kuota (slot) tugas dikurangi
      task.maxAssignees = task.maxAssignees - 1;
      await manager.save(task);

      // 5. transaksi berhasil (otomatis commit jika tidak ada error)
      return saveAssignment;
    });
  }

  async remove(id: string): Promise<{ message: string }> {
    return this.dataSource.transaction(async (manager) => {
      const assignment = await manager.findOne(TaskAssignment, {
        where: { id },
      });
      if (!assignment) {
        throw new NotFoundException(
          `Penugasan dengan id ${id} tidak ditemukan`,
        );
      }

      const task = await manager.findOne(Task, {
        where: { id: assignment.taskId },
        lock: { mode: 'pessimistic_write' },
      });

      if (task && task.status === 'in_progress') {
        const totalAssignments = await manager.count(TaskAssignment, {
          where: { taskId: assignment.taskId },
        });
        if (totalAssignments <= 1) {
          throw new ConflictException(
            'Penanggung jawab terakhir tidak dapat dihapus dari tugas yang sedang in_progress',
          );
        }
      }

      await manager.remove(assignment);

      // Kembalikan kuota (slot) tugas saat penugasan dihapus
      if (task) {
        task.maxAssignees = task.maxAssignees + 1;
        await manager.save(task);
      }

      return { message: `Penugasan dengan id ${id} berhasil dihapus` };
    });
  }
}
