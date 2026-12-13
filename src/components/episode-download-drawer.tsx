'use client';

import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import { Drawer } from './drawer';
import { Icon } from './icon';
import { useToast } from './toast';
import { enqueueBatchDownload } from './download-manager';
import { episodeTaskTitle } from '@/lib/download-naming';
import {
  countSelected,
  invertSelection,
  selectAll,
  selectedInOrder,
  toggleEpisode,
} from '@/lib/episode-selection';
import { pickSaveDirectory, supportsDirectoryPicker } from '@/lib/download-saver';
import { db } from '@/lib/db';
import { cn } from '@/lib/utils';

/**
 * 「下载剧集」抽屉：勾选若干集，一次性写入同一个文件夹。
 *
 * 与「下载本集」的区别只在保存目标：
 * - 单集：每次点击都弹一次文件选择器（必须在手势内）；
 * - 批量：点一次目录选择器，之后每集在目录里各建文件 —— 否则第 2 集开始
 *   就拿不到用户手势，showSaveFilePicker 会被浏览器直接拒绝。
 *
 * 因此批量下载只在支持 showDirectoryPicker 的 Chromium 内核可用；
 * 其它浏览器这里会禁用按钮并说明原因，而不是让任务跑到一半才失败。
 */

/** 单次批量上限：再多就不适合走浏览器缓存 + 直写，且 Cache Storage 配额也吃紧 */
export const MAX_BATCH_EPISODES = 50;

interface Props {
  open: boolean;
  onClose: () => void;
  /** 剧名，用于生成文件名 */
  title: string;
  /** 剧集 m3u8 地址列表，下标即真实集数下标 */
  episodes: string[];
  /** 当前播放集，仅用于给用户一个参照 */
  currentIndex: number;
}

export function EpisodeDownloadDrawer({ open, onClose, title, episodes, currentIndex }: Props) {
  const { toast } = useToast();
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [anchor, setAnchor] = useState<number | null>(null);
  /** 已在下载列表里的地址：默认不可选，避免重复下整集 */
  const [existing, setExisting] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  // 服务端渲染阶段没有 window，先用 false 占位，挂载后再探测，避免水合不一致
  const [dirSupported, setDirSupported] = useState(false);

  useEffect(() => {
    setDirSupported(supportsDirectoryPicker());
  }, []);

  // 每次打开都重置选择，并重新读一次已有任务：抽屉可能开着时别处删过任务
  useEffect(() => {
    if (!open) return;
    let alive = true;
    setSelected(new Set());
    setAnchor(null);
    setBusy(false);
    void db.downloads
      .toArray()
      .then((rows) => {
        if (!alive) return;
        // 失败任务允许重试，不算「已存在」
        setExisting(new Set(rows.filter((r) => r.status !== 'error').map((r) => r.url)));
      })
      .catch(() => {
        if (alive) setExisting(new Set());
      });
    return () => {
      alive = false;
    };
  }, [open]);

  /** 可勾选的集：排除已下载/已排队 */
  const candidates = useMemo(
    () => episodes.map((_, i) => i).filter((i) => !existing.has(episodes[i])),
    [episodes, existing]
  );

  const selectedCount = countSelected(selected, candidates);

  const onToggle = useCallback(
    (index: number, e: MouseEvent<HTMLButtonElement>) => {
      if (existing.has(episodes[index])) return;
      const result = toggleEpisode(selected, index, anchor, e.shiftKey);
      // Shift 区间可能跨过已下载的集：统一剔除，保持「已存在不可选」的约束
      const next = new Set<number>();
      for (const i of result.selected) {
        if (!existing.has(episodes[i])) next.add(i);
      }
      setSelected(next);
      setAnchor(result.anchor);
    },
    [anchor, episodes, existing, selected]
  );

  const onSelectAll = () => {
    const result = selectAll(candidates);
    setSelected(result.selected);
    setAnchor(null);
  };

  const onInvert = () => {
    const result = invertSelection(selected, candidates);
    setSelected(result.selected);
    setAnchor(null);
  };

  const onStart = async () => {
    if (busy) return;
    const chosen = selectedInOrder(selected).filter((i) => !existing.has(episodes[i]));
    if (chosen.length === 0) {
      toast('请先选择要下载的剧集', 'error');
      return;
    }
    if (chosen.length > MAX_BATCH_EPISODES) {
      toast(`单次最多下载 ${MAX_BATCH_EPISODES} 集，请减少选择`, 'error');
      return;
    }

    setBusy(true);
    try {
      // 注意：这是点击处理器里的第一个 await。目录选择器依赖用户手势，
      // 前面不能插入任何其它异步操作，否则浏览器会拒绝打开。
      const dir = await pickSaveDirectory();
      enqueueBatchDownload({
        batchId: `batch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        directory: dir,
        format: 'MP4',
        items: chosen.map((i) => ({
          url: episodes[i],
          title: episodeTaskTitle(title, i, episodes.length),
          episodeIndex: i,
          episodeTotal: episodes.length,
        })),
      });
      onClose();
    } catch (err) {
      if (err instanceof Error && err.message.includes('取消')) {
        toast('已取消下载', 'info');
      } else {
        toast(`无法选择保存目录：${err instanceof Error ? err.message : '未知错误'}`, 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="下载剧集"
      width="max-w-lg"
      mobileSheet
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-faint">
            已选 <span className="text-content font-medium">{selectedCount}</span> /{' '}
            {candidates.length} 集 · MP4
          </p>
          <button
            className="btn-primary btn-sm"
            onClick={() => void onStart()}
            disabled={busy || !dirSupported || selectedCount === 0}
          >
            <Icon name="download" className="w-3.5 h-3.5" />
            {busy ? '准备中...' : '开始下载'}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-faint">
            点击选择 · Shift + 点击连选一段
            {episodes.length > 0 && ` · 当前第 ${currentIndex + 1} 集`}
          </p>
          <div className="flex items-center gap-1.5">
            <button className="btn-ghost btn-sm" onClick={onSelectAll} disabled={candidates.length === 0}>
              全选
            </button>
            <button className="btn-ghost btn-sm" onClick={onInvert} disabled={candidates.length === 0}>
              反选
            </button>
            <button
              className="btn-ghost btn-sm"
              onClick={() => {
                setSelected(new Set());
                setAnchor(null);
              }}
              disabled={selected.size === 0}
            >
              清空
            </button>
          </div>
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5 max-h-[52vh] overflow-y-auto scrollbar-thin pr-1">
          {episodes.map((url, i) => {
            const done = existing.has(url);
            const active = selected.has(i);
            return (
              <button
                key={`${i}-${url}`}
                type="button"
                aria-pressed={active}
                aria-label={`第 ${i + 1} 集${done ? '（已在下载列表）' : active ? '（已选择）' : ''}`}
                title={done ? '已在下载列表' : undefined}
                disabled={done}
                onClick={(e) => onToggle(i, e)}
                className={cn(
                  'btn btn-sm !px-1 relative',
                  active ? 'episode-active' : 'btn-ghost',
                  done && 'opacity-40 cursor-not-allowed'
                )}
              >
                {i + 1}
                {done && (
                  <Icon
                    name="check"
                    className="w-3 h-3 absolute -top-1 -right-1 rounded-full bg-surface p-0.5 text-success"
                  />
                )}
              </button>
            );
          })}
        </div>

        {!dirSupported && (
          <p className="text-xs text-warning leading-relaxed">
            当前浏览器不支持选择保存目录（需要 Chrome / Edge 等 Chromium 内核）。
            可先用「下载本集」逐集下载，或换用受支持的浏览器。
          </p>
        )}

        <div className="text-[11px] text-faint leading-relaxed space-y-1">
          <p>· 保存时会让你选一个文件夹，整批剧集都写进去，文件名自动带「第 01 集」后缀。</p>
          <p>· 已在下载列表里的集会显示勾选标记并跳过；单次上限 {MAX_BATCH_EPISODES} 集。</p>
          <p>· 下载并发为 3，其余自动排队，可在「下载管理」里暂停或取消。</p>
        </div>
      </div>
    </Drawer>
  );
}
