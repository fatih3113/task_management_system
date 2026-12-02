import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('tasks')
export class Task {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 200 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 20, default: 'todo' })
  status: string;

  @Column({ type: 'varchar', length: 20, default: 'medium' })
  priority: string;

  @Column({ type: 'date', nullable: true })
  dueDate: string | null;

  /** Maks anggota yang bisa di-assign ke task ini (seperti stok produk). Default 5. */
  @Column({ type: 'int', default: 5 })
  maxAssignees: number;

  @Column({ type: 'uuid' })
  projectId: string;

  @ManyToOne('Project', {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'projectId' })
  project: object;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
