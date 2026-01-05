import { apiFetch } from "./client";
import { ApiResult } from "./types";
import { API_ENDPOINTS } from "./endpoints";

export type PeopleRole = "Owner" | "Admin" | "Editor" | "Viewer";
export type PeopleStatus = "Active" | "Pending" | "Cancelled";

export type Member = {
  id: string;
  name: string;
  email: string;
  role: PeopleRole;
  status: PeopleStatus;
};

export const peopleApi = {
  list: () => apiFetch<ApiResult<Member[]>>(API_ENDPOINTS.people.list),
  updateRole: (id: string, role: PeopleRole) =>
    apiFetch<ApiResult<Member>>(API_ENDPOINTS.people.role(id), { method: "PATCH", body: { role } }),
  remove: (id: string) =>
    apiFetch<ApiResult<null>>(API_ENDPOINTS.people.remove(id), { method: "DELETE" }),
};
