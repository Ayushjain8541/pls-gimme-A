import { timingSafeEqual } from "node:crypto";
import { AppError } from "./errors";

export function hosted() {
  return process.env.VERCEL === "1" && process.env.VERCEL_ENV !== "development";
}

// The entire library belongs to a single user. Never open it to anonymous traffic.
export function accessDenied(request: Request) {
  if (!hosted()) return;
  const password = process.env.GIMMEA_PASSWORD;
  const headers = { "Cache-Control": "private, no-store" };
  if (!password)
    return new Response("Private library access is not configured.", {
      status: 503,
      headers,
    });
  const expected = Buffer.from(
    "Basic " + Buffer.from("gimmea:" + password).toString("base64"),
  );
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
    return new Response("Sign in to your library.", {
      status: 401,
      headers: {
        ...headers,
        "WWW-Authenticate": 'Basic realm="GimmeA", charset="UTF-8"',
      },
    });
}

export function checkOrigin(req: Request) {
  const url = new URL(req.url);
  const host = req.headers.get("host") || url.host;
  const origin = req.headers.get("origin");
  if (hosted()) {
    if (
      (origin && origin !== "https://" + host) ||
      req.headers.get("sec-fetch-site") === "cross-site"
    )
      throw new AppError("forbidden", "Requests must come from this app.", 403);
    return;
  }
  // vercel dev proxies the original loopback host to a random Next.js port.
  const forwarded =
    process.env.VERCEL_ENV === "development" &&
    req.headers.get("x-forwarded-host");
  const loopback = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
  if (!loopback.test(host) || (forwarded && !loopback.test(forwarded)))
    throw new AppError(
      "forbidden",
      "This app accepts local requests only.",
      403,
    );
  if (
    origin &&
    origin !== url.origin &&
    origin !== "http://" + (forwarded || host)
  )
    throw new AppError("forbidden", "Requests must come from this app.", 403);
}
