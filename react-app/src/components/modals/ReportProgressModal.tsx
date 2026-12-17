import React, { useEffect, useState } from 'react';
import { FileUp, Paperclip, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Attachment } from '../../types/domain';
import { fmtDate, formatFileSize } from '../../utils/format';
import { officerTaskProgress } from '../../utils/normalize';
import { Modal } from '../common/Modal';

function readFileAsDataUrl(file: File): Promise<Attachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        data: String(reader.result || ''),
      });
    reader.onerror = () => reject(new Error(`Không đọc được tệp ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export const ReportProgressModal: React.FC = () => {
  const {
    db,
    reportModalTaskId,
    closeReportModal,
    activeOfficerId,
    staffName,
    submitProgressReport,
  } = useApp();

  const task = db.tasks.find((t) => t.id === reportModalTaskId) || null;

  const [progress, setProgress] = useState(0);
  const [content, setContent] = useState('');
  const [obstacle, setObstacle] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (reportModalTaskId && task && activeOfficerId) {
      setProgress(officerTaskProgress(task, activeOfficerId));
      setContent('');
      setObstacle('');
      setFiles([]);
      setError('');
    }
  }, [reportModalTaskId, activeOfficerId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleFilesChange = (incoming: FileList | null) => {
    if (!incoming) return;
    const list = Array.from(incoming);
    if (list.length > 4) {
      setError('Chỉ được đính kèm tối đa 4 tệp trong một lần báo cáo.');
      return;
    }
    const tooLarge = list.find((f) => f.size > 700 * 1024);
    if (tooLarge) {
      setError(`Tệp "${tooLarge.name}" vượt quá 700 KB. Vui lòng giảm dung lượng.`);
      return;
    }
    setError('');
    setFiles(list);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    if (!content.trim()) {
      setError('Vui lòng nhập nội dung báo cáo tiến độ.');
      return;
    }
    if (files.length > 4 || files.some((f) => f.size > 700 * 1024)) {
      setError('Kiểm tra số lượng (tối đa 4 tệp) hoặc dung lượng (≤ 700 KB/tệp).');
      return;
    }

    setError('');
    setBusy(true);
    try {
      const attachments: Attachment[] = [];
      for (const f of files) {
        attachments.push(await readFileAsDataUrl(f));
      }
      const ok = await submitProgressReport({
        taskId: task.id,
        progress,
        content,
        obstacle,
        attachments,
      });
      if (ok) closeReportModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đọc được tệp đính kèm.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={Boolean(reportModalTaskId && task)}
      onClose={closeReportModal}
      title={`Báo cáo tiến độ – ${staffName(activeOfficerId)}`}
      subtitle={task ? `${task.title} · Hạn: ${fmtDate(task.due)}` : undefined}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Nội dung báo cáo tiến độ *
          </label>
          <textarea
            rows={4}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Nêu công việc đã thực hiện, kết quả đạt được..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0F3D2E] focus:outline-none"
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-700">
              Tiến độ hoàn thành cá nhân (%)
            </label>
            <span className="rounded-lg bg-[#0F3D2E] px-2.5 py-0.5 text-xs font-bold text-white tabular-nums">
              {progress}%
            </span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="flex-1 accent-[#0F3D2E]"
            />
            <input
              type="number"
              min={0}
              max={100}
              required
              value={progress}
              onChange={(e) =>
                setProgress(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
              }
              className="w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-semibold text-center tabular-nums focus:border-[#0F3D2E] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Khó khăn, vướng mắc (nếu có)
          </label>
          <input
            type="text"
            value={obstacle}
            onChange={(e) => setObstacle(e.target.value)}
            placeholder="Nêu khó khăn hoặc đề xuất hỗ trợ..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#0F3D2E] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Đính kèm tệp, hình ảnh (tối đa 4 tệp, ≤ 700 KB/tệp)
          </label>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-4 text-center hover:border-[#0F3D2E] hover:bg-emerald-50/30 transition-colors">
            <FileUp className="h-5 w-5 text-slate-400" />
            <span className="mt-1 text-xs font-medium text-slate-600">
              Bấm để chọn ảnh hoặc tài liệu đính kèm
            </span>
            <input
              type="file"
              multiple
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv"
              onChange={(e) => handleFilesChange(e.target.files)}
              className="hidden"
            />
          </label>

          {files.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {files.map((f, idx) => (
                <span
                  key={f.name + idx}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs text-slate-700"
                >
                  <Paperclip className="h-3 w-3 text-slate-500" />
                  <span className="max-w-[170px] truncate">{f.name}</span>
                  <span className="text-slate-400">({formatFileSize(f.size)})</span>
                  <button
                    type="button"
                    onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded p-0.5 text-slate-400 hover:text-rose-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={closeReportModal}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-[#0F3D2E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14503C] disabled:opacity-60"
          >
            {busy ? 'Đang gửi...' : 'Gửi báo cáo tiến độ'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
