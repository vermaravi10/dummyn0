import type { ApiLayer } from "./contracts";
import { nestApi } from "./providers/http-provider";

const api: ApiLayer = nestApi;

export { api };
export type {
  ApiLayer,
  AuthApi,
  ChatFeedApi,
  ProjectApi,
  ProjectHistoryApi,
} from "./contracts";
