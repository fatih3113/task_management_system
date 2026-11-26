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

  async findOne(id: number): Promise<TaskAssignment> {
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

  /**
   * Flow transaksi atomik (seperti user membeli produk):
   * 1. Cek task ada & valid        → seperti cek produk tersedia
   * 2. Cek member ada & satu tim   → seperti cek user valid
   * 3. Cek slot tersisa            → seperti cek stok produk
   * 4. Cek duplikat assignment     → seperti cek order sudah ada
   * 5. Buat assignment (atomic)    → seperti buat order + kurangi stok
   * 6. Commit → transaksi berhasil
   */
  async create(dto: CreateTaskAssignmentDto): Promise<TaskAssignment> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const manager = queryRunner.manager;

      // ── LANGKAH 1: Cek task ada (lock baris agar tidak race condition) ──
      const task: any = await manager.getRepository('Task').findOne({
        where: { id: dto.taskId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!task) {
        throw new NotFoundException(
          `Task dengan id ${dto.taskId} tidak ditemukan`,
        );
      }

      // ── LANGKAH 2: Cek status task masih bisa diassign ──────────────────
      if (['done', 'cancelled'].includes(task.status)) {
        throw new BadRequestException(
          `Tugas yang berstatus "${task.status}" tidak dapat ditugaskan ke anggota lagi`,
        );
      }

      // ── LANGKAH 3: Cek member ada & satu tim dengan project ─────────────
      const member: any = await manager.getRepository('Member').findOne({
        where: { id: dto.memberId },
      });
      if (!member) {
        throw new NotFoundException(
          `Member dengan id ${dto.memberId} tidak ditemukan`,
        );
      }

      const project: any = await manager.getRepository('Project').findOne({
        where: { id: task.projectId },
      });
      if (project && member.teamId !== project.teamId) {
        throw new BadRequestException(
          'Anggota hanya boleh ditugaskan pada tugas dari tim yang sama',
        );
      }

      // ── LANGKAH 4: Cek duplikat assignment ──────────────────────────────
      const existing = await manager.getRepository('TaskAssignment').findOne({
        where: { taskId: dto.taskId, memberId: dto.memberId },
      });
      if (existing) {
        throw new ConflictException(
          'Anggota ini sudah ditugaskan pada tugas tersebut',
        );
      }

      // ── LANGKAH 5: Cek slot tersisa (stok) ──────────────────────────────
      const currentAssignees = await manager
        .getRepository('TaskAssignment')
        .count({ where: { taskId: dto.taskId } });

      if (currentAssignees >= task.maxAssignees) {
        throw new BadRequestException(
          `Slot penugasan penuh (maks ${task.maxAssignees} anggota, saat ini ${currentAssignees})`,
        );
      }

      // ── LANGKAH 6: Buat assignment & commit ─────────────────────────────
      const assignment = manager.getRepository('TaskAssignment').create({
        taskId: dto.taskId,
        memberId: dto.memberId,
      });
      const saved = await manager.getRepository('TaskAssignment').save(assignment);

      await queryRunner.commitTransaction(); // ✅ Transaksi berhasil

      return this.findOne((saved as any).id);
    } catch (err) {
      await queryRunner.rollbackTransaction(); // ❌ Transaksi gagal, rollback
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async remove(id: number): Promise<{ message: string }> {
    const assignment = await this.findOne(id);
    const manager = this.taskAssignmentRepository.manager;

    const task: any = await manager.getRepository('Task').findOne({
      where: { id: assignment.taskId },
    });

    if (task && task.status === 'in_progress') {
      const totalAssignments = await this.taskAssignmentRepository.count({
        where: { taskId: assignment.taskId },
      });
      if (totalAssignments <= 1) {
        throw new ConflictException(
          'Penanggung jawab terakhir tidak dapat dihapus dari tugas yang sedang in_progress',
        );
      }
    }

    await this.taskAssignmentRepository.remove(assignment);
    return { message: `Penugasan dengan id ${id} berhasil dihapus` };
  }
}
