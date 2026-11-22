declare module "mime-types" {
  /**
   * 查询扩展名对应的响应类型及默认字符集。
   * @param extension 文件扩展名或路径。
   * @returns 完整的响应类型，未知扩展名返回 false。
   */
  export function contentType(extension: string): string | false;
}
