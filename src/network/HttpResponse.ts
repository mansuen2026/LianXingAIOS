export interface HttpResponse<T> {
  status: number;
  headers: Headers;
  body: T;
  success: boolean;
}
