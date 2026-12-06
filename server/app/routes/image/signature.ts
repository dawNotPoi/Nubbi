/** PNG 的完整八字节文件签名。 */
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

/**
 * 核对图床声明的格式与文件头。AVIF 同时识别主品牌及兼容品牌。
 * @param bytes 上传文件内容。
 * @param mime 声明的图片格式。
 * @returns 文件头是否属于该格式。
 */
export function matchesImageSignature(bytes: Buffer, mime: string): boolean {
  switch (mime) {
    case "image/png": return bytes.subarray(0, 8).equals(PNG_SIGNATURE);
    case "image/jpeg": return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "image/gif": return ["GIF87a", "GIF89a"].includes(bytes.toString("latin1", 0, 6));
    case "image/webp": return bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP";
    case "image/avif": {
      if (bytes.length < 16 || bytes.toString("latin1", 4, 8) !== "ftyp") return false;
      const end = bytes.readUInt32BE(0) || bytes.length;
      if (end < 16 || end > bytes.length) return false;
      for (let pos = 8; pos + 4 <= end; pos += 4) {
        if (pos === 12) continue;
        const brand = bytes.toString("latin1", pos, pos + 4);
        if (brand === "avif" || brand === "avis") return true;
      }
      return false;
    }
    default: return false;
  }
}
