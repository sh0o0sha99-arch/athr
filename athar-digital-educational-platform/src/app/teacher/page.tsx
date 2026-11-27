import type { Metadata } from "next";
import { TeacherApp } from "@/components/teacher/teacher-app";

export const metadata: Metadata = { title: "لوحة تحكم المعلمة" };

export default function TeacherPage() {
  return <TeacherApp />;
}
