import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UnitJourney } from "@/components/student/unit-journey";
import { getPublicSettings, getUnits } from "@/lib/server";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const units = await getUnits();
  const unit = units.find((u) => u.id === id);
  return { title: unit ? unit.title : "وحدة غير موجودة" };
}

export default async function UnitPage({ params }: Props) {
  const { id } = await params;
  const [units, settings] = await Promise.all([getUnits(), getPublicSettings()]);
  const index = units.findIndex((u) => u.id === id);
  if (index < 0) notFound();
  return <UnitJourney key={units[index].id} unit={units[index]} index={index} settings={settings} />;
}
