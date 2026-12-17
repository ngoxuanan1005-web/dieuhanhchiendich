import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getDeadlineMeta, isSafeDataUrl, localDateStr, safeKey } from '../format';
import {
  computeTaskProgress,
  normalizeChecklist,
  normalizeDb,
  officerTaskProgress,
} from '../normalize';
import type { Task } from '../../types/domain';

describe('Core Enterprise Utilities', () => {
  it('normalizes legacy array data and RTDB object maps safely', () => {
    const raw = {
      staff: {
        s1: { id: 's1', name: 'Cán bộ A', position: 'CB', group: 'Tổ 1', active: true },
        s2: { id: 's2', name: 'Cán bộ B', active: 'false' },
      },
      tasks: {
        t1: {
          id: 't1',
          title: 'Kiểm tra cư trú',
          staffIds: ['s1', 's2'],
          status: 'Đang thực hiện',
          staffProgress: { s1: 100, s2: 50 },
          checklist: [
            { id: 'c1', text: 'Bước 1', done: true, doneBy: 'Cán bộ A' },
            { id: 'c2', text: '   ', done: false },
          ],
          updates: {
            u1: {
              id: 'u1',
              staffId: 's1',
              date: '2026-12-17T08:00:00.000Z',
              progress: 100,
              content: 'Đã xong phần 1',
              directives: {
                d1: { id: 'd1', date: '2026-12-17T09:00:00.000Z', content: 'Tốt', by: 'Chỉ huy' },
              },
            },
          },
        },
      },
      activity: {
        a1: { id: 'a1', text: 'Giao việc', date: '2026-12-17T07:00:00.000Z' },
      },
    };

    const db = normalizeDb(raw);
    expect(db.staff).toHaveLength(2);
    expect(db.staff[1].active).toBe(false);
    expect(db.tasks).toHaveLength(1);
    expect(db.tasks[0].priority).toBe('medium');
    expect(db.tasks[0].progress).toBe(75);
    expect(db.tasks[0].checklist).toHaveLength(1);
    expect(db.tasks[0].checklist[0].doneBy).toBe('Cán bộ A');
    expect(db.tasks[0].updates[0].directives).toHaveLength(1);
    expect(db.activity).toHaveLength(1);
  });

  it('normalizes missing or map-formatted checklists reliably', () => {
    expect(normalizeChecklist(undefined)).toEqual([]);
    expect(
      normalizeChecklist({
        k1: { id: 'c1', text: 'Đầu việc 1', done: 1 },
        k2: { id: 'c2', text: 'Đầu việc 2', done: 0 },
      })
    ).toEqual([
      { id: 'c1', text: 'Đầu việc 1', done: true, doneBy: undefined, doneAt: undefined },
      { id: 'c2', text: 'Đầu việc 2', done: false, doneBy: undefined, doneAt: undefined },
    ]);
  });

  it('computes single and multi-officer progress accurately', () => {
    const multiTask: Task = {
      id: 't1',
      title: 'T',
      staffIds: ['s1', 's2'],
      staffId: 's1',
      group: '',
      start: '2026-12-17',
      due: '2026-12-20',
      desc: '',
      status: 'Đang thực hiện',
      priority: 'high',
      progress: 0,
      staffProgress: { s1: 100, s2: 20 },
      checklist: [],
      createdAt: 1,
      updates: [],
    };
    expect(computeTaskProgress(multiTask)).toBe(60);
    expect(officerTaskProgress(multiTask, 's1')).toBe(100);
    expect(officerTaskProgress(multiTask, 's2')).toBe(20);
  });

  it('computes SLA deadline metadata accurately', () => {
    const now = new Date(2026, 11, 17, 10, 0, 0);
    expect(getDeadlineMeta({ status: 'Hoàn thành', due: '2026-12-10' }, now)).toEqual({
      label: 'Đã hoàn thành',
      tone: 'done',
      daysDiff: null,
    });
    expect(getDeadlineMeta({ status: 'Đang thực hiện', due: '2026-12-15' }, now)).toEqual({
      label: 'Quá hạn 2 ngày',
      tone: 'late',
      daysDiff: -2,
    });
    expect(getDeadlineMeta({ status: 'Đang thực hiện', due: '2026-12-17' }, now)).toEqual({
      label: 'Hạn hôm nay',
      tone: 'today',
      daysDiff: 0,
    });
    expect(getDeadlineMeta({ status: 'Mới giao', due: '2026-12-19' }, now)).toEqual({
      label: 'Còn 2 ngày',
      tone: 'soon',
      daysDiff: 2,
    });
  });

  it('formats local dates without UTC midnight drift', () => {
    const dt = new Date(2026, 11, 17, 1, 30, 0); // 01:30 AM local time
    expect(localDateStr(dt)).toBe('2026-12-17');
  });

  it('sanitizes unsafe data URLs and Firebase keys', () => {
    expect(isSafeDataUrl('data:image/png;base64,AAAA')).toBe(true);
    expect(isSafeDataUrl('data:application/pdf;base64,BBBB')).toBe(true);
    expect(isSafeDataUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeDataUrl('data:image/svg+xml,<svg onload=alert(1)>')).toBe(false);
    expect(isSafeDataUrl('javascript:alert(1)')).toBe(false);
    expect(safeKey('a.b#c$d[e]/f')).toBe('a_b_c_d_e__f');
  });

  it('keeps legacy Firebase paths strictly read-only in firebaseSync.ts', () => {
    const syncPath = path.resolve(__dirname, '../../services/firebaseSync.ts');
    const src = fs.readFileSync(syncPath, 'utf8');
    expect(src).toContain('cax_cuu_an_enterprise_v1');
    expect(src).toContain('LEGACY_V2_ROOT');
    const legacySection = src.slice(src.indexOf('fetchLegacyCloudData'));
    expect(legacySection).toContain('get(ref(rtdb, LEGACY_V2_ROOT))');
    expect(legacySection).not.toMatch(/\b(set|update|remove|runTransaction)\s*\(/);
  });
});
