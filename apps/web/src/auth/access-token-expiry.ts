// Decode the unverified JWT payload only for refresh scheduling. The API still
// verifies the signature and expiry on every authenticated request.
export function accessTokenExpiresAt(accessToken: string): number | undefined {
  const payload = accessToken.split(".")[1];
  if (!payload) {
    return;
  }

  try {
    const { exp } = JSON.parse(
      atob(payload.replaceAll("-", "+").replaceAll("_", "/")),
    );
    if (typeof exp === "number" && Number.isSafeInteger(exp * 1000)) {
      return exp * 1000;
    }
  } catch {
    // If the expiry is unknown, the API's normal authentication path applies.
  }
}
