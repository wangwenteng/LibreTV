'use client';

import { useEffect, useState } from 'react';
import { Icon } from './icon';
import { cn } from '@/lib/utils';

/**
 * 回到顶部悬浮按钮（搜索结果页用）。
 *
 * 搜索结果可以「加载更多」到很长，滚到底后要回到搜索框得手动拖很久。
 * 这里只在真正滚下去之后才出现，避免挡住首屏内容；滚动位置用 rAF 节流，
 * 长列表页面不会因为每次 scroll 事件都 setState 而掉帧。
 */

/** 超过这个滚动距离才显示：约一屏多一点，太早出现会盖住结果区 */
const SHOW_AFTER_PX = 480;

export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setVisible(window.scrollY > SHOW_AFTER_PX);
      });
    };
    // 刷新后浏览器会恢复滚动位置：挂载时先对齐一次，别等用户先滚一下才出现
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const onBackToTop = () => {
    // 尊重系统的「减少动态效果」：此时直接跳转，不做平滑滚动
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  return (
    <button
      type="button"
      onClick={onBackToTop}
      // 隐藏时不进 Tab 序列、也不被读屏器念到；视觉上只做位移+淡出
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      aria-label="回到顶部"
      title="回到顶部"
      className={cn(
        'fixed right-4 sm:right-6 z-30 size-10 rounded-full',
        // 避开 iPhone 底部安全区，别压在 Home 指示条上
        'bottom-[calc(1.5rem+env(safe-area-inset-bottom))]',
        'flex items-center justify-center border border-line bg-surface-raised/90 backdrop-blur',
        'text-muted shadow-lg shadow-black/10 transition-all duration-200',
        'hover:text-content hover:bg-hover active:scale-95',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40',
        visible ? 'opacity-100 translate-y-0' : 'pointer-events-none translate-y-2 opacity-0'
      )}
    >
      <Icon name="arrowUp" className="w-5 h-5" />
    </button>
  );
}
