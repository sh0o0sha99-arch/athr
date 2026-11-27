import { HomeExperience } from "@/components/student/home-sections";
import { getPublicSettings, getUnits } from "@/lib/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [units, settings] = await Promise.all([getUnits(), getPublicSettings()]);
  return <HomeExperience units={units} settings={settings} />;
}
