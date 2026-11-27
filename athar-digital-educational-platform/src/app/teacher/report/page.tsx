import type { Metadata } from "next";
import { ReportView } from "@/components/teacher/report-view";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "تقرير شواهد نواتج التعلم والخطط العلاجية والإثرائية وقياس الأثر" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ReportPage({ searchParams }: Props) {
  const sp = await searchParams;
  const get = (k: string) => {
    const v = sp[k];
    return typeof v === "string" ? v : "";
  };
  const path = get("path");
  return (
    <ReportView
      initial={{
        unitId: get("unitId"),
        section: get("section"),
        path: path === "remedial" || path === "enrichment" ? path : "",
        q: get("q"),
      }}
    />
  );
}
