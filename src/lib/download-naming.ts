/**
 * 下载文件名与集数命名：纯函数，便于单测。
 *
 * 批量下载一次写几十个文件，命名必须满足两件事：
 * - 文件系统里按名称排序等于按集数排序（集数补零）；
 * - 不出现 Windows/macOS 非法字符，也不以点或空格结尾（否则文件会被系统吞掉）。
 */

/** Windows 禁用字符 + 控制字符 */
const ILLEGAL_CHARS = /[\\/:*?"<>|\u0000-\u001f]/g;

/** 文件名主体长度上限：留出扩展名与「第 N 集」后缀的空间 */
const DEFAULT_MAX_LENGTH = 120;

/**
 * 清洗文件名主体：替换非法字符、压缩空白、去掉结尾的点与空格。
 * 清洗后为空（纯符号标题）时退回「未命名」，避免生成 `.mp4` 这种隐藏文件。
 */
export function sanitizeFilename(raw: string, maxLength = DEFAULT_MAX_LENGTH): string {
  const cleaned = raw
    .replace(ILLEGAL_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '');
  if (!cleaned) return '未命名';
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength).trim() : cleaned;
}

/**
 * 集数的补零位数：至少 2 位，总集数更多时按总位数走。
 * 24 集 → 第01集；120 集 → 第001集。
 */
export function episodeDigits(total: number): number {
  return Math.max(2, String(Math.max(1, total)).length);
}

/** 集数后缀：单集（电影）返回空串，多集返回「 第01集」 */
export function episodeSuffix(index: number, total: number): string {
  if (total <= 1) return '';
  return ` 第${String(index + 1).padStart(episodeDigits(total), '0')}集`;
}

/**
 * 下载管理面板里显示的任务标题（不带扩展名）。
 * 与文件名同规则，保证面板里看到的集数和磁盘上的文件对得上。
 */
export function episodeTaskTitle(title: string, index: number, total: number): string {
  return sanitizeFilename(`${sanitizeFilename(title)}${episodeSuffix(index, total)}`);
}

/**
 * 写入磁盘的文件名：标题 + 集数 + 扩展名。
 * 先清洗主体再拼扩展名——不能先拼再清洗，否则扩展名里的字符可能被替换。
 */
export function episodeFileName(title: string, index: number, total: number, ext: string): string {
  const extension = ext.replace(/^\./, '').toLowerCase();
  return `${episodeTaskTitle(title, index, total)}.${extension}`;
}
