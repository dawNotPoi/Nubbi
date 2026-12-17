import type { ApiSuccess } from "@shared/contracts/response";
import type { Response } from "express";

/**
 * 统一输出业务接口的成功响应，空结果仍携带 data 字段。
 * @param res 当前请求的响应对象。
 * @param data 已处理的业务数据。
 * @param message 当前操作的成功提示。
 * @returns 无返回值。
 */
export const successResponse = (
  res: Response,
  data: unknown = null,
  message = "success",
): void => {
  res.json({
    code: 1,
    message,
    data,
  } satisfies ApiSuccess<unknown>);
};

