import type { ApiLayer } from "./contracts";
import { nestApi } from "./providers/http-provider";

const api: ApiLayer = nestApi;

export { api };
export type { ApiLayer, AuthApi, ProjectApi, ProjectHistoryApi } from "./contracts";
