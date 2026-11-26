import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateTeamDto {
  @IsString()
  @IsNotEmpty({ message: 'Nama tim tidak boleh kosong' })
  @MaxLength(50, { message: 'Nama tim maksimal 50 karakter' })
  nama: string;

  @IsOptional()
  @IsString()
  description?: string;
}

