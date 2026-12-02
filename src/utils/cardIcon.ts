/** 卡片图标上传契约（后台新增卡片与客户端卡片申请共用） */
export const CARD_ICON_MAX_BYTES = 512 * 1024;
export const CARD_ICON_ACCEPT = ['image/png', 'image/jpeg', 'image/webp'];
export const CARD_ICON_ACCEPT_ATTR = 'image/png,image/jpeg,image/webp';

/** 图片转 Data URL（格式与大小校验；返回错误信息或 null） */
export const readCardIconAsDataUrl = (file: File): Promise<{ dataUrl?: string; error?: string }> => new Promise(resolve => {
  if (!CARD_ICON_ACCEPT.includes(file.type)) { resolve({ error: '图标仅支持 PNG、JPEG 或 WebP 格式' }); return; }
  if (file.size > CARD_ICON_MAX_BYTES) { resolve({ error: '图标文件不能超过 512KB' }); return; }
  const reader = new FileReader();
  reader.onload = () => resolve({ dataUrl: String(reader.result) });
  reader.onerror = () => resolve({ error: '图标读取失败，请重试' });
  reader.readAsDataURL(file);
});

/** 地址校验：站内 /... 路径或合法 http/https（空值视为通过，必填由调用方判断） */
export const isValidCardAddress = (value: string): boolean => {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return true;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};
