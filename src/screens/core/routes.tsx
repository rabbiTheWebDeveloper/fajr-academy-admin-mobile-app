import type { RouteDef } from "@/navigation/route-table";
import HomeScreen from "@/screens/core/HomeScreen";
import MenuScreen from "@/screens/core/MenuScreen";
import NotificationsScreen from "@/screens/core/NotificationsScreen";

/** The app's own screens: the Home and Menu tabs and the notification list */
export const routes: RouteDef[] = [
  // "Home" fits both things the tab can show; HomeScreen renames its app bar "Dashboard" when the role may see it
  { name: "Home", title: "Home", path: "/", component: HomeScreen },
  { name: "Menu", title: "Menu", component: MenuScreen },
  { name: "Notifications", title: "Notifications", path: "/notifications", permission: "notifications", component: NotificationsScreen },
];
