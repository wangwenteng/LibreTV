import { describe, expect, it } from 'vitest';
import {
  episodeDigits,
  episodeFileName,
  episodeSuffix,
  episodeTaskTitle,
  sanitizeFilename,
} from './download-naming';

describe('sanitizeFilename', () => {
  it('替换各平台的非法字符', () => {
    expect(sanitizeFilename('a/b\\c:d*e?f"g<h>i|j')).toBe('a b c d e f g h i j');
  });

  it('压缩空白并去掉首尾空格', () => {
    expect(sanitizeFilename('  复仇者   联盟  ')).toBe('复仇者 联盟');
  });

  it('去掉结尾的点与空格，避免 Windows 吞文件', () => {
    expect(sanitizeFilename('标题...')).toBe('标题');
    expect(sanitizeFilename('标题 . . ')).toBe('标题');
  });

  it('纯符号标题退回「未命名」', () => {
    expect(sanitizeFilename('///')).toBe('未命名');
    expect(sanitizeFilename('')).toBe('未命名');
  });

  it('超长标题按长度截断', () => {
    expect(sanitizeFilename('x'.repeat(200), 10)).toHaveLength(10);
  });
});

describe('集数补零', () => {
  it('至少两位', () => {
    expect(episodeDigits(1)).toBe(2);
    expect(episodeDigits(9)).toBe(2);
    expect(episodeDigits(10)).toBe(2);
  });

  it('总集数变多时跟着加位', () => {
    expect(episodeDigits(100)).toBe(3);
    expect(episodeDigits(1000)).toBe(4);
  });
});

describe('episodeSuffix', () => {
  it('多集带补零后缀', () => {
    expect(episodeSuffix(0, 24)).toBe(' 第01集');
    expect(episodeSuffix(11, 24)).toBe(' 第12集');
    expect(episodeSuffix(99, 120)).toBe(' 第100集');
  });

  it('单集（电影）没有后缀', () => {
    expect(episodeSuffix(0, 1)).toBe('');
    expect(episodeSuffix(0, 0)).toBe('');
  });
});

describe('episodeFileName', () => {
  it('标题 + 集数 + 扩展名', () => {
    expect(episodeFileName('复仇者联盟', 2, 24, 'mp4')).toBe('复仇者联盟 第03集.mp4');
  });

  it('扩展名统一小写且去掉多余的点', () => {
    expect(episodeFileName('片子', 0, 1, '.MP4')).toBe('片子.mp4');
  });

  it('标题里的非法字符不会泄漏到路径里', () => {
    const name = episodeFileName('片名/带:非法*字符', 0, 2, 'mp4');
    expect(name).toBe('片名 带 非法 字符 第01集.mp4');
    expect(name).not.toMatch(/[\\/:*?"<>|]/);
  });

  it('清洗后不会只剩扩展名', () => {
    expect(episodeFileName('***', 0, 1, 'mp4')).toBe('未命名.mp4');
  });
});

describe('episodeTaskTitle', () => {
  it('与文件名主体一致，但不带扩展名', () => {
    expect(episodeTaskTitle('片名', 4, 12)).toBe('片名 第05集');
    expect(episodeFileName('片名', 4, 12, 'mp4')).toBe(`${episodeTaskTitle('片名', 4, 12)}.mp4`);
  });
});
