import { authRequest } from "../../libs/api";
import type { Employee, ProfileInput } from "../employees/api";

export const getProfile = () => authRequest<Employee>("/profile");

export const updateProfile = (input: ProfileInput) => authRequest<Employee>("/profile", { method: "PUT", body: input });

export const changePassword = (currentPassword: string, newPassword: string) =>
  authRequest<void>("/profile/password", { method: "PUT", body: { currentPassword, newPassword } });
