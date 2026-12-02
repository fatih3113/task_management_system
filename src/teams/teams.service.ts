import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Team } from './entities/team.entity.js';
import { CreateTeamDto } from './dto/create-team.dto.js';
import { UpdateTeamDto } from './dto/update-team.dto.js';

@Injectable()
export class TeamsService {
  constructor(
    @InjectRepository(Team)
    private readonly teamRepository: Repository<Team>,
  ) {}

  async findAll(): Promise<Team[]> {
    return this.teamRepository.find({
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Team> {
    const team = await this.teamRepository.findOne({
      where: { id },
      relations: { projects: true },
    });

    if (!team) {
      throw new NotFoundException(`Team dengan id ${id} tidak ditemukan`);
    }

    return team;
  }

  async create(dto: CreateTeamDto): Promise<Team> {
    if (!dto.nama) {
      throw new BadRequestException('Nama tim tidak boleh kosong');
    }
    const existing = await this.teamRepository.findOne({
      where: { nama: dto.nama },
    });

    if (existing) {
      throw new ConflictException(`Tim dengan nama "${dto.nama}" sudah ada`);
    }

    const team = this.teamRepository.create({
      nama: dto.nama,
      description: dto.description ?? null,
    });

    const saved = await this.teamRepository.save(team);
    return this.findOne(saved.id);
  }

  async update(id: string, dto: UpdateTeamDto): Promise<Team> {
    const team = await this.teamRepository.findOne({ where: { id } });

    if (!team) {
      throw new NotFoundException(`Team dengan id ${id} tidak ditemukan`);
    }

    if (dto.nama && dto.nama !== team.nama) {
      const existing = await this.teamRepository.findOne({
        where: { nama: dto.nama },
      });
      if (existing) {
        throw new ConflictException(`Tim dengan nama "${dto.nama}" sudah ada`);
      }
    }

    if (dto.nama !== undefined) team.nama = dto.nama;
    if (dto.description !== undefined) team.description = dto.description;

    await this.teamRepository.save(team);
    return this.findOne(id);
  }

  async remove(id: string): Promise<{ message: string }> {
    const team = await this.teamRepository.findOne({ where: { id } });

    if (!team) {
      throw new NotFoundException(`Team dengan id ${id} tidak ditemukan`);
    }

    const totalProjects = await this.teamRepository.manager
      .getRepository('Project')
      .count({ where: { teamId: id } });

    if (totalProjects > 0) {
      throw new ConflictException(
        `Tim "${team.nama}" tidak dapat dihapus karena masih memiliki ${totalProjects} proyek`,
      );
    }

    const totalMembers = await this.teamRepository.manager
      .getRepository('Member')
      .count({ where: { teamId: id } });

    if (totalMembers > 0) {
      throw new ConflictException(
        `Tim "${team.nama}" tidak dapat dihapus karena masih memiliki ${totalMembers} anggota`,
      );
    }

    await this.teamRepository.remove(team);
    return { message: `Tim "${team.nama}" berhasil dihapus` };
  }
}
