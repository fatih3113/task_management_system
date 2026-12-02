# Task Management API

REST API untuk manajemen tim, proyek, tugas, penugasan anggota, dan riwayat log status tugas menggunakan **UUID**. Dibangun dengan **NestJS**, **TypeORM**, dan **PostgreSQL**.

---

## 🚀 Cara Menjalankan

### 1. Prasyarat
- Node.js >= 18
- Docker & Docker Compose
- pnpm

### 2. Clone & Install
```bash
git clone <repo-url>
cd uts_framework
pnpm install
```

### 3. Konfigurasi Environment
Buat file `.env` di root project:
```env
PORT=3000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=5433
DB_USERNAME=postgres
DB_PASSWORD=postgres123
DB_DATABASE=uts_db
```

### 4. Jalankan Database (Docker)
```bash
docker compose up -d
```

> **Penting (migrasi dari integer ke UUID):** Jika database sebelumnya sudah memiliki tabel dengan `id` bertipe `integer`, hapus tabel lama terlebih dahulu sebelum menjalankan aplikasi agar TypeORM membuat ulang kolom dengan tipe `uuid`:
> ```sql
> DROP TABLE IF EXISTS task_status_logs, task_assignments, tasks, projects, members, teams CASCADE;
> ```

### 5. Jalankan Aplikasi
```bash
# Mode development (auto-reload)
pnpm run start:dev

# Mode production
pnpm run build
pnpm run start:prod
```

Aplikasi berjalan di: `http://localhost:3000`

> Tabel database dibuat otomatis oleh TypeORM (`synchronize: true`) saat mode `development`.

---

## 🗄️ Struktur Tabel & Relasi

### Diagram Relasi
```
teams (1) ──────< projects (N)
  │                   │
  │                   └──────< tasks (N)
  │                              │   │
  └──────< members (N)           │   └──────< task_status_logs (N)
                │                │
                └──────< task_assignments (N) >┘
```

### Tabel Master

#### `teams`
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid (PK) | Auto generate UUID |
| `nama` | varchar(100) | Nama tim, **UNIQUE** |
| `description` | text | Deskripsi (opsional) |
| `createdAt` | timestamp | Dibuat otomatis |
| `updatedAt` | timestamp | Diperbarui otomatis |

#### `members`
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid (PK) | Auto generate UUID |
| `nama` | varchar(100) | Nama anggota |
| `email` | varchar(150) | Email, **UNIQUE** |
| `role` | varchar(50) | Peran anggota |
| `teamId` | uuid (FK) | Referensi ke `teams.id` (`ON DELETE RESTRICT`) |
| `createdAt` | timestamp | Dibuat otomatis |
| `updatedAt` | timestamp | Diperbarui otomatis |

#### `projects`
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid (PK) | Auto generate UUID |
| `nama` | varchar(150) | Nama proyek (DTO maks 100 karakter) |
| `description` | text | Deskripsi (opsional) |
| `status` | varchar(20) | Wajib diisi: `active` / `on_hold` / `completed` |
| `startDate` | date | Tanggal mulai (opsional) |
| `endDate` | date | Tanggal selesai (opsional) |
| `teamId` | uuid (FK) | Referensi ke `teams.id` (`ON DELETE RESTRICT`) |
| `createdAt` | timestamp | Dibuat otomatis |
| `updatedAt` | timestamp | Diperbarui otomatis |

#### `tasks`
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid (PK) | Auto generate UUID |
| `title` | varchar(200) | Judul tugas |
| `description` | text | Deskripsi (opsional) |
| `status` | varchar(20) | `todo` / `in_progress` / `done` / `cancelled` (default: `todo`) |
| `priority` | varchar(20) | `low` / `medium` / `high` (default: `medium`) |
| `dueDate` | date | Tenggat waktu (opsional) |
| `maxAssignees` | integer | Kuota/sisa slot anggota yang bisa di-assign (default: `5`, berkurang `-1` tiap assignment) |
| `projectId` | uuid (FK) | Referensi ke `projects.id` (`ON DELETE RESTRICT`) |
| `createdAt` | timestamp | Dibuat otomatis |
| `updatedAt` | timestamp | Diperbarui otomatis |

### Tabel Transaksi

#### `task_assignments` *(Tabel Transaksi Utama)*
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid (PK) | Auto generate UUID |
| `taskId` | uuid (FK) | Referensi ke `tasks.id` (`ON DELETE CASCADE`) |
| `memberId` | uuid (FK) | Referensi ke `members.id` (`ON DELETE RESTRICT`) |
| `assignedAt` | timestamp | Waktu penugasan (kolom DB: `assigned_at`) |
| `createdAt` | timestamp | Dibuat otomatis |
| `updatedAt` | timestamp | Diperbarui otomatis |

> **UNIQUE:** Kombinasi `(taskId, memberId)` tidak boleh duplikat.

#### `task_status_logs` *(Tabel Detail / Log Transaksi)*
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid (PK) | Auto generate UUID |
| `taskId` | uuid (FK) | Referensi ke `tasks.id` (`ON DELETE CASCADE`) |
| `oldStatus` | varchar(20) | Status sebelumnya (`-` saat task baru dibuat) |
| `newStatus` | varchar(20) | Status baru |
| `note` | text | Catatan otomatis (misal penugasan member / pembuatan task) |
| `changedAt` | timestamp | Waktu perubahan dicatat otomatis |

---

## 🧪 Panduan Tes Manual di Postman (Lengkap + Tes Transaksi)

> **Setting wajib di Postman untuk request `POST` dan `PATCH`:**
> Pilih tab **Body** → pilih **raw** → ubah dropdown format di sebelah kanan menjadi **JSON**.
> Semua ID sekarang bertipe **string UUID** (contoh: `"a3f8c2d0-1b4e-4f9a-8c1d-1234567890ab"`).

Berikut urutan tes manual dari awal sampai selesai (ganti nilai `<TEAM_ID>`, `<PROJECT_ID>`, `<MEMBER_1_ID>`, `<MEMBER_2_ID>`, `<TASK_ID>`, `<ASSIGNMENT_ID>` dengan UUID dari response sebelumnya):

### Tahap 1 — Siapkan Data Master (`teams`, `projects`, `members`, `tasks`)

#### 1. Buat Tim (`POST /teams`)
- **URL:** `http://localhost:3000/teams`
- **Body (JSON):**
```json
{
  "nama": "Tim Backend Alpha",
  "description": "Tim pengembangan API"
}
```
- **Hasil diharapkan:** Status `201 Created`, copy nilai `id` UUID tim sebagai `<TEAM_ID>`.

#### 2. Buat Project (`POST /projects`)
- **URL:** `http://localhost:3000/projects`
- **Body (JSON):**
```json
{
  "teamId": "<TEAM_ID>",
  "nama": "Aplikasi Task Management",
  "status": "active",
  "description": "Project UAS Framework",
  "startDate": "2026-12-01",
  "endDate": "2026-12-31"
}
```
- **Hasil diharapkan:** Status `201 Created`, copy nilai `id` UUID project sebagai `<PROJECT_ID>`.
- **Tes validasi status (opsional):** Coba ganti `"status": "bebas"` → harus ditolak `400 Bad Request` karena hanya boleh `active`, `on_hold`, atau `completed`.

#### 3. Tambah Member ke Tim (`POST /members`)
- **URL:** `http://localhost:3000/members`
- **Body (JSON) — Member 1:**
```json
{
  "teamId": "<TEAM_ID>",
  "nama": "Budi Santoso",
  "email": "budi@example.com",
  "role": "Backend Developer"
}
```
- **Body (JSON) — Member 2** *(untuk menguji kuota habis nanti)*:
```json
{
  "teamId": "<TEAM_ID>",
  "nama": "Siti Aminah",
  "email": "siti@example.com",
  "role": "Frontend Developer"
}
```
- **Hasil diharapkan:** Status `201 Created`, copy masing-masing `id` UUID sebagai `<MEMBER_1_ID>` dan `<MEMBER_2_ID>`.

#### 4. Buat Task dengan Kuota Slot Terbatas (`POST /tasks`)
Set `"maxAssignees": 1` supaya kita mudah mengetes kuota berkurang lalu habis saat transaksi!
- **URL:** `http://localhost:3000/tasks`
- **Body (JSON):**
```json
{
  "projectId": "<PROJECT_ID>",
  "title": "Implementasi API Transaksi",
  "description": "Membuat transaksi assignment dengan TypeORM",
  "priority": "high",
  "maxAssignees": 1,
  "dueDate": "2026-12-20"
}
```
- **Hasil diharapkan:** Status `201 Created`, `status` otomatis `"todo"`, `maxAssignees: 1`. Copy `id` UUID task sebagai `<TASK_ID>`.
- **Cek log awal:** Panggil `GET http://localhost:3000/task-status-logs/task/<TASK_ID>` → otomatis tercatat 1 baris: `oldStatus: "-"`, `newStatus: "todo"`, `note: "Tugas baru dibuat"`.

---

### Tahap 2 — Tes Transaksi Utama (`dataSource.transaction`)

Transaksi terjadi di **`POST /task-assignments`** ([`TaskAssignmentsService.create`](src/task_assignments/task_assignments.service.ts)). Dalam 1 transaksi database atomik, sistem melakukan:
1. Validasi `Task`, `Member`, `Project`, cek duplikat, & cek kuota (`maxAssignees > 0`)
2. Simpan data penugasan ke **`task_assignments`**
3. Simpan log detail penugasan ke **`task_status_logs`**
4. Kurangi kuota `maxAssignees` di **`tasks`** (`maxAssignees - 1`)

#### A. Tes Transaksi Berhasil
1. Kirim `POST http://localhost:3000/task-assignments`
   ```json
   {
     "taskId": "<TASK_ID>",
     "memberId": "<MEMBER_1_ID>"
   }
   ```
   - **Hasil diharapkan:** Status `201 Created`, mengembalikan data assignment dengan `id` UUID (`<ASSIGNMENT_ID>`).
2. **Verifikasi 3 tabel yang berubah bersamaan:**
   - `GET http://localhost:3000/task-assignments?taskId=<TASK_ID>` → data assignment muncul.
   - `GET http://localhost:3000/task-status-logs/task/<TASK_ID>` → bertambah 1 log baru dengan `note`: `"Member \"Budi Santoso\" ditugaskan ke tugas \"Implementasi API Transaksi\""`.
   - `GET http://localhost:3000/tasks/<TASK_ID>` → kolom `maxAssignees` berubah dari `1` menjadi **`0`** (stok/kuota berkurang).

#### B. Tes Transaksi Gagal & Rollback
Pastikan jika salah satu validasi gagal, transaksi di-rollback dan database tidak berubah:

1. **Duplikat Assignment (`409 Conflict`):**
   - Kirim lagi `POST http://localhost:3000/task-assignments` dengan `{ "taskId": "<TASK_ID>", "memberId": "<MEMBER_1_ID>" }`.
   - **Hasil diharapkan:** Status `409 Conflict` (`"Anggota ini sudah ditugaskan pada tugas tersebut"`).
2. **Kuota/Stok Habis (`400 Bad Request`):**
   - Kirim `POST http://localhost:3000/task-assignments` untuk Member 2:
     ```json
     {
       "taskId": "<TASK_ID>",
       "memberId": "<MEMBER_2_ID>"
     }
     ```
   - **Hasil diharapkan:** Status `400 Bad Request` (`"Kuota penugasan untuk tugas \"Implementasi API Transaksi\" sudah habis"`).
   - **Verifikasi rollback:** Cek `GET /task-assignments?taskId=<TASK_ID>` (tetap 1 data), `GET /task-status-logs/task/<TASK_ID>` (tidak bertambah), `GET /tasks/<TASK_ID>` (`maxAssignees` tetap `0`, tidak jadi `-1`).
3. **Member Beda Tim (`400 Bad Request`):**
   - Buat tim baru (`POST /teams` → `<TEAM_2_ID>`) dan member baru di tim tersebut (`POST /members` dengan `teamId: "<TEAM_2_ID>"` → `<MEMBER_TIM_2_ID>`).
   - Buat task baru dengan `maxAssignees: 2` di Project Tim 1 (`<TASK_2_ID>`).
   - Coba assign Member Tim 2 ke Task Tim 1:
     ```json
     {
       "taskId": "<TASK_2_ID>",
       "memberId": "<MEMBER_TIM_2_ID>"
     }
     ```
   - **Hasil diharapkan:** Status `400 Bad Request` (`"Anggota hanya boleh ditugaskan pada tugas dari tim yang sama"`). Cek `GET /tasks/<TASK_2_ID>` → `maxAssignees` tetap `2` (tidak berkurang).

#### C. Tes Pengembalian Kuota saat Hapus Penugasan (`DELETE /task-assignments/:id`)
1. Selama task masih berstatus `todo`, kirim `DELETE http://localhost:3000/task-assignments/<ASSIGNMENT_ID>`.
2. **Hasil diharapkan:** Status `200 OK`.
3. Cek `GET http://localhost:3000/tasks/<TASK_ID>` → `maxAssignees` kembali bertambah dari `0` menjadi **`1`**.
*(Setelah tes ini, assign lagi `{ "taskId": "<TASK_ID>", "memberId": "<MEMBER_1_ID>" }` agar bisa lanjut ke Tahap 3.)*

---

### Tahap 3 — Tes Alur Status Task & Riwayat Log

1. **Ubah status ke `in_progress` (`PATCH /tasks/<TASK_ID>`):**
   ```json
   {
     "status": "in_progress"
   }
   ```
   - **Hasil diharapkan:** Status `200 OK`, `status` menjadi `"in_progress"`.
   - *(Catatan: Jika task belum punya minimal 1 assignment, request ini akan ditolak `400 Bad Request`.)*
2. **Ubah status ke `done` (`PATCH /tasks/<TASK_ID>`):**
   ```json
   {
     "status": "done"
   }
   ```
   - **Hasil diharapkan:** Status `200 OK`, `status` menjadi `"done"`.
3. **Tes status final (`400 Bad Request`):**
   - Coba `PATCH /tasks/<TASK_ID>` dengan `{ "status": "todo" }` → ditolak karena `done` sudah final.
   - Coba `POST /task-assignments` ke `<TASK_ID>` → ditolak karena tugas berstatus `done` tidak dapat di-assign lagi.
4. **Cek Riwayat Lengkap (`GET /task-status-logs/task/<TASK_ID>`):**
   - **Hasil diharapkan:** Urutan log lengkap dari awal sampai akhir:
     1. `-` → `todo` (`Tugas baru dibuat`)
     2. `todo` → `todo` (`Member "Budi Santoso" ditugaskan ke tugas ...`)
     3. `todo` → `in_progress`
     4. `in_progress` → `done`

---

### Tahap 4 — Tes Endpoint Lainnya (`GET`, `PATCH`, `DELETE`)

| Aksi | Method & URL | Contoh Body (JSON) |
|---|---|---|
| List semua / filter | `GET /teams`, `GET /members?teamId=<TEAM_ID>`, `GET /projects?status=active`, `GET /tasks?priority=high` | *(tanpa body)* |
| Detail by ID | `GET /teams/<TEAM_ID>`, `GET /members/<MEMBER_1_ID>`, `GET /projects/<PROJECT_ID>`, `GET /tasks/<TASK_ID>`, `GET /task-assignments/<ASSIGNMENT_ID>` | *(tanpa body)* |
| Update tim | `PATCH /teams/<TEAM_ID>` | `{ "nama": "Tim Alpha V2" }` |
| Update member | `PATCH /members/<MEMBER_1_ID>` | `{ "role": "Lead Developer" }` |
| Update project | `PATCH /projects/<PROJECT_ID>` | `{ "status": "on_hold" }` |
| Hapus task | `DELETE /tasks/<TASK_ID>` | *(otomatis hapus `task_assignments` & `task_status_logs` via CASCADE)* |
| Hapus project | `DELETE /projects/<PROJECT_ID>` | *(gagal `409 Conflict` jika masih punya task)* |
| Hapus member | `DELETE /members/<MEMBER_1_ID>` | *(gagal `409 Conflict` jika masih punya assignment)* |
| Hapus tim | `DELETE /teams/<TEAM_ID>` | *(gagal `409 Conflict` jika masih punya project atau anggota)* |

---

## 📡 Ringkasan API Endpoints

Base URL: `http://localhost:3000`

| Modul | Endpoints |
|---|---|
| **Teams** | `GET /teams`, `GET /teams/:id`, `POST /teams`, `PATCH /teams/:id`, `DELETE /teams/:id` |
| **Members** | `GET /members`, `GET /members/:id`, `POST /members`, `PATCH /members/:id`, `DELETE /members/:id` |
| **Projects** | `GET /projects`, `GET /projects/:id`, `POST /projects`, `PATCH /projects/:id`, `DELETE /projects/:id` |
| **Tasks** | `GET /tasks`, `GET /tasks/:id`, `POST /tasks`, `PATCH /tasks/:id`, `DELETE /tasks/:id` |
| **Task Assignments** | `GET /task-assignments`, `GET /task-assignments/:id`, `POST /task-assignments`, `DELETE /task-assignments/:id` |
| **Task Status Logs** | `GET /task-status-logs`, `GET /task-status-logs/task/:taskId` |

---

## ⚠️ Aturan Bisnis

| # | Aturan |
|---|---|
| 1 | Semua primary key & foreign key memakai format **UUID** |
| 2 | Satu anggota hanya bisa di-assign ke satu tugas **satu kali** (`UNIQUE (taskId, memberId)`) |
| 3 | Penugasan (`POST /task-assignments`) memakai `dataSource.transaction()`: cek kuota `maxAssignees`, simpan assignment, catat log ke `task_status_logs`, dan kurangi `maxAssignees` secara atomik |
| 4 | Anggota hanya boleh di-assign ke tugas dari proyek milik tim yang sama |
| 5 | Tugas tidak bisa dibuat di proyek yang berstatus `completed` |
| 6 | Status tugas hanya bisa berpindah: `todo → in_progress / cancelled`, `in_progress → todo / done / cancelled` (`done` & `cancelled` bersifat final) |
| 7 | Status `in_progress` butuh minimal **1 anggota** ter-assign, dan penanggung jawab terakhir tidak bisa dihapus saat task masih `in_progress` |
| 8 | Anggota tidak bisa pindah tim atau dihapus jika masih punya penugasan aktif |
| 9 | Tim tidak bisa dihapus jika masih punya proyek atau anggota, dan proyek tidak bisa dihapus jika masih punya tugas |

---

## 🛠️ Teknologi

| Teknologi | Versi |
|---|---|
| NestJS | ^12.x |
| TypeORM | ^1.x |
| PostgreSQL | 17 |
| Node.js | >= 18 |
| TypeScript | ^6.x |

---

## 📂 Struktur Folder

```
src/
├── teams/              # Modul Tim
├── members/            # Modul Anggota
├── projects/           # Modul Proyek
├── tasks/              # Modul Tugas
├── task_assignments/   # Modul Penugasan (Transaksi utama)
├── task_status_logs/   # Modul Riwayat Status & Log Transaksi
├── app.module.ts
└── main.ts
```
