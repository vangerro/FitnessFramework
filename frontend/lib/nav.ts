export const TRACKING_HREF = "/tracking";
export const PLANS_HREF = "/plans";

export function primaryTabs(isTrainer: boolean) {
  const tabs = [
    { href: TRACKING_HREF, label: "Tracking" },
    { href: PLANS_HREF, label: "Plans" },
  ];
  if (isTrainer) tabs.push({ href: "/trainer", label: "Clients" });
  return tabs;
}

export function isTabActive(pathname: string, href: string): boolean {
  if (href === "/trainer") return pathname === "/trainer" || pathname.startsWith("/trainer/");
  if (href === PLANS_HREF) return pathname === PLANS_HREF || pathname === "/workouts";
  if (href === TRACKING_HREF) {
    return (
      pathname === TRACKING_HREF ||
      pathname === "/weight" ||
      pathname === "/measurements" ||
      pathname === "/dashboard"
    );
  }
  return pathname === href;
}
