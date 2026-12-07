import { useQuery } from "@tanstack/react-query";

import { api } from "./api";

export type UserMe = {
  id: number;
  email: string;
  height_cm: number | null;
  birthday: string | null;
  age: number | null;
  trainer_username: string | null;
  display_name: string | null;
};

export function useMe() {
  return useQuery({
    queryKey: ["users", "me"],
    queryFn: async () => (await api.get("/users/me")).data as UserMe,
  });
}

