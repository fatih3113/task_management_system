import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { Project } from './entities/project.entity.js';
import { CreateProjectDto, FindProjectsQueryDto } from './dto/create-project.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,
  ) {}

  async findAll(query: FindProjectsQueryDto): Promise<Project[]> {
    const where: FindOptionsWhere<Project> = {};
    if (query.teamId) where.teamId = query.teamId;
    if (query.status) where.status = query.status;

    return this.projectRepository.find({
      where,
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Project> {
    const project = await this.projectRepository.findOne({ where: { id } });

    if (!project) {
      throw new NotFoundException(`Project dengan id ${id} tidak ditemukan`);
    }

    return project;
  }

  async create(dto: CreateProjectDto): Promise<Project> {
    const teamExists = await this.projectRepository.manager
      .getRepository('Team')
      .exists({ where: { id: dto.teamId } });
    if (!teamExists) {
      throw new NotFoundException(`Team dengan id ${dto.teamId} tidak ditemukan`);
    }

    this.assertDateRange(dto.startDate, dto.endDate);

    const project = this.projectRepository.create({
      teamId: dto.teamId,
      nama: dto.nama,
      description: dto.description ?? null,
      startDate: dto.startDate ? dto.startDate.slice(0, 10) : null,
      endDate: dto.endDate ? dto.endDate.slice(0, 10) : null,
      status: dto.status,
    });

    const saved = await this.projectRepository.save(project);
    return this.findOne(saved.id);
  }

  async update(id: string, dto: UpdateProjectDto): Promise<Project> {
    const project = await this.projectRepository.findOne({ where: { id } });
    if (!project) {
      throw new NotFoundException(`Project dengan id ${id} tidak ditemukan`);
    }

    const effectiveStart =
      dto.startDate !== undefined
        ? dto.startDate.slice(0, 10)
        : (project.startDate ?? undefined);
    const effectiveEnd =
      dto.endDate !== undefined
        ? dto.endDate.slice(0, 10)
        : (project.endDate ?? undefined);

    this.assertDateRange(effectiveStart, effectiveEnd);

    if (dto.nama !== undefined) project.nama = dto.nama;
    if (dto.description !== undefined) project.description = dto.description;
    if (dto.status !== undefined) project.status = dto.status;
    if (dto.startDate !== undefined) project.startDate = dto.startDate.slice(0, 10);
    if (dto.endDate !== undefined) project.endDate = dto.endDate.slice(0, 10);

    await this.projectRepository.save(project);
    return this.findOne(id);
  }

  async remove(id: string): Promise<{ message: string }> {
    const project = await this.projectRepository.findOne({ where: { id } });
    if (!project) {
      throw new NotFoundException(`Project dengan id ${id} tidak ditemukan`);
    }

    const totalTasks = await this.projectRepository.manager
      .getRepository('Task')
      .count({ where: { projectId: id } });

    if (totalTasks > 0) {
      throw new ConflictException(
        `Project "${project.nama}" tidak dapat dihapus karena masih memiliki ${totalTasks} tugas`,
      );
    }

    await this.projectRepository.remove(project);
    return { message: `Project "${project.nama}" berhasil dihapus` };
  }

  private assertDateRange(start?: string, end?: string): void {
    if (start && end && end.slice(0, 10) < start.slice(0, 10)) {
      throw new BadRequestException('endDate tidak boleh lebih awal dari startDate');
    }
  }
}