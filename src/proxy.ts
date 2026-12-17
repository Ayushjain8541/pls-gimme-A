import { accessDenied } from "./server/access";

export function proxy(request: Request) {
  return accessDenied(request);
}
