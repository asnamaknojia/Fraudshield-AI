import { api, parse } from "./apiClient";
import { UserProfileSchema } from "../types/api";

export const userService = {
  async profile(userId: string, signal?: AbortSignal) {
    const { data } = await api.get(`/api/users/${encodeURIComponent(userId)}/profile`, { signal });
    return parse(UserProfileSchema, data, "user profile");
  },
};
