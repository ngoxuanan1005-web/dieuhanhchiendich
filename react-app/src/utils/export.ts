import type { DbState, Task, TaskUpdate } from '../types/domain';

export function exportJsonBackup(db: DbState): void {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'sao_luu_cong_an_xa_cuu_an_enterprise.json';
  a.click();
  URL.revokeObjectURL(a.href);
}

export interface ReportRow {
  task: Task;
  update: TaskUpdate;
  date: Date;
}

export function exportDailyStatsCsv(
  rows: ReportRow[],
  staffNameFn: (id: string) => string
): void {
  const header = 'Ngay bao cao,Can bo,Nhiem vu,Phan tram tien do,Noi dung bao cao,Kho khan\n';
  const body = rows
    .map((r) =>
      [
        r.date.toLocaleString('vi-VN'),
        staffNameFn(r.update.staffId || r.task.staffId),
        r.task.title,
        `${Number(r.update.progress) || 0}%`,
        r.update.content || '',
        r.update.obstacle || '',
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    )
    .join('\n');

  const blob = new Blob(['\ufeff' + header + body], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'thong_ke_bao_cao_tien_do_theo_ngay.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}
