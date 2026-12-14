/**
 * Routes that render completely bare (no AppHeader/nav/footer/drawers/tour/
 * shortcuts/toasts) — just the auth card. Shared by server middleware/layout
 * and the client HeaderSwitch so the logged-out view never flashes app chrome.
 */
export function isBareAuthPath(pathname: string): boolean {
  const path = (pathname || "").split("?")[0].split("#")[0];
  if (!path) return false;
  return (
    path === "/login" ||
    path === "/register" ||
    path === "/forgot-password" ||
    path === "/reset-password" ||
    path.startsWith("/reset-password/") ||
    path === "/verify" ||
    path.startsWith("/verify/") ||
    path === "/verify-email" ||
    path.startsWith("/verify-email/")
  );
}
