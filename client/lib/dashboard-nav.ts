import {
  FolderGit2,
  LayoutDashboard,
  Settings,
  type LucideIcon,
} from "lucide-react";

export type DashboardNavItem = {
  href: string;
  title: string;
  icon: LucideIcon;
  exact?: boolean;
};

export type DashboardNavGroup = {
  label: string;
  items: DashboardNavItem[];
};

export const dashboardNavGroups: DashboardNavGroup[] = [
  {
    label: "Workspace",
    items: [
      {
        href: "/dashboard",
        title: "Overview",
        icon: LayoutDashboard,
        exact: true,
      },
      {
        href: "/dashboard/repositories",
        title: "Repositories",
        icon: FolderGit2,
      },
    ],
  },
  {
    label: "Account",
    items: [
      {
        href: "/dashboard/settings",
        title: "Settings",
        icon: Settings,
      },
    ],
  },
];

export function isDashboardNavActive(
  pathname: string,
  href: string,
  exact?: boolean
) {
  return exact
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}