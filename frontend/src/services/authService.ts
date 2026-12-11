import { api, parse } from "./apiClient";
import { TokenSchema, UserOutSchema } from "../types/api";

export const authService = {
  async login(email: string, password: string) {
    const { data } = await api.post("/api/auth/login", { email, password });
    return parse(TokenSchema, data, "login");
  },
  /** Self-registration always creates a customer account; elevated roles are provisioned by an admin. */
  async register(full_name: string, email: string, password: string) {
    const { data } = await api.post("/api/auth/register", { full_name, email, password, role: "customer" });
    return parse(UserOutSchema, data, "registration");
  },
};
