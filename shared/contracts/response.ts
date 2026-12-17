/** 业务接口成功时返回的数据。删除等不需要返回实体的接口可以明确使用 null。 */
export interface ApiSuccess<T> {
  code: 1;
  message: string;
  data: T;
}

/** 校验失败时可能只有字段错误，业务失败时可以附带额外数据和可识别的错误码。 */
export interface ApiFailure {
  code: 0;
  message: string;
  errorCode?: string;
  data?: unknown;
  errors?: unknown;
  error?: string;
}

/** 只在 HTTP 收发边界使用，页面直接使用成功分支中的业务类型。 */
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
