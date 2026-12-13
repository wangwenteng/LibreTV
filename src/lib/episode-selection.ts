/**
 * 剧集选择状态：纯函数，供「下载剧集」抽屉使用，便于单测。
 *
 * 交互约定（与常见文件管理器一致）：
 * - 单击：切换该集；
 * - Shift + 单击：把「锚点集 → 当前集」整段设成当前集的新状态；
 *   锚点保持不变，连续 Shift 点击可以继续扩大/缩小范围；
 * - 全选 / 反选：只作用于传入的候选集（已下载的集由调用方先排除）。
 */

export interface SelectionResult {
  selected: Set<number>;
  /** 下一次 Shift 点击的起点；普通点击后更新为当前集 */
  anchor: number | null;
}

/** 单击 / Shift 区间选择 */
export function toggleEpisode(
  selected: ReadonlySet<number>,
  index: number,
  anchor: number | null,
  shiftKey: boolean
): SelectionResult {
  const next = new Set(selected);

  if (shiftKey && anchor !== null && anchor !== index) {
    const turnOn = !next.has(index);
    const from = Math.min(anchor, index);
    const to = Math.max(anchor, index);
    for (let i = from; i <= to; i += 1) {
      if (turnOn) next.add(i);
      else next.delete(i);
    }
    return { selected: next, anchor };
  }

  if (next.has(index)) next.delete(index);
  else next.add(index);
  return { selected: next, anchor: index };
}

/** 全选：只选候选项，已下载的不在内 */
export function selectAll(indices: Iterable<number>): SelectionResult {
  const selected = new Set(indices);
  return { selected, anchor: null };
}

/** 反选：候选项里没选中的选上，选中的取消 */
export function invertSelection(
  selected: ReadonlySet<number>,
  indices: Iterable<number>
): SelectionResult {
  const next = new Set<number>();
  for (const i of indices) {
    if (!selected.has(i)) next.add(i);
  }
  return { selected: next, anchor: null };
}

/** 已选集数（用于按钮上的计数） */
export function countSelected(selected: ReadonlySet<number>, indices: Iterable<number>): number {
  let n = 0;
  for (const i of indices) if (selected.has(i)) n += 1;
  return n;
}

/** 把选择集转成升序数组：入队顺序要稳定，不能依赖 Set 的插入顺序 */
export function selectedInOrder(selected: ReadonlySet<number>): number[] {
  return [...selected].sort((a, b) => a - b);
}
