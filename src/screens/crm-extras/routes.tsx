import type { RouteDef } from "@/navigation/route-table";
import AffiliationScreen from "@/screens/crm-extras/AffiliationScreen";
import FeedbackScreen from "@/screens/crm-extras/FeedbackScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "Feedback", title: "Student Feedback", path: "/feedback", permission: "student-feedback", component: FeedbackScreen },
  { name: "Affiliation", title: "Affiliation Links", path: "/affiliation", permission: "affiliation-links", component: AffiliationScreen },
];
