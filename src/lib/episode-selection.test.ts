import { describe, expect, it } from 'vitest';
import {
  countSelected,
  invertSelection,
  selectAll,
  selectedInOrder,
  toggleEpisode,
} from './episode-selection';

const asArray = (s: ReadonlySet<number>) => [...s].sort((a, b) => a - b);

describe('toggleEpisode', () => {
  it('单击切换并更新锚点', () => {
    const r = toggleEpisode(new Set(), 3, null, false);
    expect(asArray(r.selected)).toEqual([3]);
    expect(r.anchor).toBe(3);

    const off = toggleEpisode(r.selected, 3, r.anchor, false);
    expect(asArray(off.selected)).toEqual([]);
    expect(off.anchor).toBe(3);
  });

  it('Shift 点击把区间整段选中', () => {
    const r = toggleEpisode(new Set([1]), 5, 1, true);
    expect(asArray(r.selected)).toEqual([1, 2, 3, 4, 5]);
    // 锚点保持不变，方便继续扩大范围
    expect(r.anchor).toBe(1);
  });

  it('Shift 点击已选中的末端会把区间取消', () => {
    const r = toggleEpisode(new Set([1, 2, 3, 4]), 4, 1, true);
    expect(asArray(r.selected)).toEqual([]);
    expect(r.anchor).toBe(1);
  });

  it('反向 Shift（当前集在锚点之前）同样成立', () => {
    const r = toggleEpisode(new Set(), 2, 5, true);
    expect(asArray(r.selected)).toEqual([2, 3, 4, 5]);
    expect(r.anchor).toBe(5);
  });

  it('没有锚点时 Shift 退化为普通点击', () => {
    const r = toggleEpisode(new Set(), 4, null, true);
    expect(asArray(r.selected)).toEqual([4]);
    expect(r.anchor).toBe(4);
  });

  it('锚点与当前集相同也按普通点击处理', () => {
    const r = toggleEpisode(new Set([4]), 4, 4, true);
    expect(asArray(r.selected)).toEqual([]);
  });

  it('区间只影响范围，不动范围外的选中项', () => {
    const r = toggleEpisode(new Set([0, 9]), 2, 5, true);
    expect(asArray(r.selected)).toEqual([0, 2, 3, 4, 5, 9]);
  });

  it('不修改传入的 Set', () => {
    const original = new Set([1]);
    toggleEpisode(original, 3, 1, true);
    expect(asArray(original)).toEqual([1]);
  });
});

describe('selectAll / invertSelection', () => {
  it('全选只作用于候选项', () => {
    const r = selectAll([0, 2, 5]);
    expect(asArray(r.selected)).toEqual([0, 2, 5]);
    expect(r.anchor).toBeNull();
  });

  it('反选在候选集内取补', () => {
    const r = invertSelection(new Set([0, 5]), [0, 2, 5]);
    expect(asArray(r.selected)).toEqual([2]);
  });

  it('反选会清掉不在候选集里的旧选择', () => {
    const r = invertSelection(new Set([7]), [0, 2]);
    expect(asArray(r.selected)).toEqual([0, 2]);
  });
});

describe('countSelected / selectedInOrder', () => {
  it('计数只算候选项', () => {
    expect(countSelected(new Set([0, 7]), [0, 2])).toBe(1);
  });

  it('输出固定升序，不依赖插入顺序', () => {
    expect(selectedInOrder(new Set([5, 1, 3]))).toEqual([1, 3, 5]);
  });
});
