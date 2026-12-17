export async function digestPassword(value: string): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Trình duyệt không hỗ trợ mã hóa mật khẩu (Web Crypto API).');
  }
  const bytes = new TextEncoder().encode(value);
  const hash = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
