import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('task_status_logs')
export class TaskStatusLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  taskId: string;

  @Column({ type: 'varchar', length: 20 })
  oldStatus: string;

  @Column({ type: 'varchar', length: 20 })
  newStatus: string;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @CreateDateColumn()
  changedAt: Date;

  @ManyToOne('Task', {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'taskId' })
  task: object;
}
