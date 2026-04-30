import { createNestHttpClient } from "@/lib/api/client/http-client";
import { applyDefaultNestInterceptors } from "@/lib/api/interceptors/http-interceptors";

export const playgroundHttp = applyDefaultNestInterceptors(createNestHttpClient());

